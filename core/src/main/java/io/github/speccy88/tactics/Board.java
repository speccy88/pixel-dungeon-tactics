package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import java.util.Arrays;

/** The map, vision and collision rules share a single integer cell space. */
public final class Board {
    public static final int W = 29, H = 29, SIZE = W * H, SIGHT = 7;
    public static final char ROCK='#', FLOOR='.', POOL='~', COLUMN='O', SPIKES='^', CHEST='C',
        OPEN='c', RUNE='*', SPENT='o', STAIRS='>', WELL='+', DRY='-', TORCH='t', FALL='f', FLAG='v';
    public static final String TILES = "#.~O^Cc*o>+-tfv";
    public static final int[] STEPS = {-W,1,W,-1,1-W,W+1,W-1,-1-W};
    public final char[] tile = new char[SIZE];
    public final boolean[] seen = new boolean[SIZE], visible = new boolean[SIZE];
    private final int[] queue = new int[SIZE], parent = new int[SIZE];

    public Board() { Arrays.fill(tile, ROCK); }
    public static int x(int c) { return c % W; }
    public static int y(int c) { return c / W; }
    public static int at(int x, int y) { return x < 0 || x >= W || y < 0 || y >= H ? -1 : x + W*y; }
    public static boolean valid(int c) { return c >= 0 && c < SIZE; }
    public static int distance(int a, int b) { return Math.max(Math.abs(x(a)-x(b)), Math.abs(y(a)-y(b))); }
    public static boolean solid(char t) { return t==ROCK || t==COLUMN || t==TORCH || t==FALL || t==FLAG; }
    public boolean open(int c) { return valid(c) && !solid(tile[c]); }

    public boolean adjacent(int from, int to) {
        return open(to) && distance(from,to)==1 &&
            (open(at(x(from), y(to))) || open(at(x(to), y(from))));
    }

    /** Integer ray; both field of view and ability plans use these exact samples. */
    public static int onRay(int from, int through, int step) {
        int n=distance(from,through);
        if (n==0) return from;
        return at(x(from)+nearest((x(through)-x(from))*step,n),
                  y(from)+nearest((y(through)-y(from))*step,n));
    }

    // Match Java's nearest integer with ties toward positive infinity. TeaVM's
    // float round disagreed at negative half-steps, changing sight and enemy AI.
    private static int nearest(int numerator, int denominator) {
        return numerator>=0 ? (numerator+denominator/2)/denominator
            : -((-numerator+(denominator-1)/2)/denominator);
    }

    public boolean clear(int from, int to) {
        if (!valid(from) || !valid(to)) return false;
        int prev=from, n=distance(from,to);
        for (int i=1; i<=n; i++) {
            int c=onRay(from,to,i);
            if (!open(at(x(prev),y(c))) && !open(at(x(c),y(prev)))) return false;
            if (c!=to && !open(c)) return false;
            prev=c;
        }
        return true;
    }

    /** Trace one straight ray through an aim point. Rounding a second line
     * to each intermediate cell can move that line into a neighboring wall. */
    public IntArray beam(int from,int target,int range) {
        IntArray result=new IntArray(range);
        int d=distance(from,target),previous=from;
        for(int i=1;i<=range;i++) {
            int c=onRay(from,target,i);
            if (!adjacent(previous,c)) break;
            if (i>d && !clear(from,c)) break;
            result.add(c);
            previous=c;
        }
        return result;
    }

    /** Newly seen spikes are a hard stop even if they are off the planned path. */
    public boolean reveal(int p) {
        Arrays.fill(visible,false);
        boolean hazard=false;
        for (int j=-SIGHT;j<=SIGHT;j++) for (int i=-SIGHT;i<=SIGHT;i++) {
            int c=at(x(p)+i,y(p)+j);
            if (!valid(c) || i*i+j*j> SIGHT*SIGHT+3 || !clear(p,c)) continue;
            if (!seen[c] && tile[c]==SPIKES) hazard=true;
            visible[c]=seen[c]=true;
        }
        return hazard;
    }

    /** Visible and remembered terrain only. Automated travel never steps on spikes. */
    public IntArray path(int from, int goal, boolean[] blocked, boolean knownOnly) {
        IntArray path=new IntArray();
        if (!open(from) || !open(goal) || from==goal) return path;
        Arrays.fill(parent,-1);
        int head=0, tail=1;
        queue[0]=from;
        parent[from]=from;
        while (head<tail && parent[goal]<0) {
            int cur=queue[head++];
            for (int step:STEPS) {
                int c=cur+step;
                if (!valid(c) || parent[c]>=0 || !adjacent(cur,c) || (knownOnly && (!seen[c] || tile[c]==SPIKES))
                    || (blocked!=null && blocked[c] && c!=goal)) continue;
                parent[c]=cur;
                queue[tail++]=c;
            }
        }
        if (parent[goal]>=0) {
            for (int c=goal;c!=from;c=parent[c]) path.add(c);
            path.reverse();
        }
        return path;
    }
}
