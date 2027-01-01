package io.github.speccy88.tactics;

import com.badlogic.gdx.math.RandomXS128;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Enemy.*;

/** A braided grid of nine rooms. Each horizontal band has at least two ways out. */
final class FloorBuilder {
    private final Run run;
    private final Board b;
    private final RandomXS128 random;
    private final int[] rooms = new int[9];
    private static final int[][] ROSTER = {
        {GEL,BAT,GEL,BOW,BAT}, {BOW,MAUL,BAT,GEL,PIKE}, {PIKE,BOW,IMP,MAUL,BAT}, {WISP,BOW,MAUL,IMP,PIKE}
    };
    FloorBuilder(Run run) {
        this.run=run;
        b=run.board=new Board();
        random=new RandomXS128(0x1ff324afL*run.seed + 7919L*run.depth + (run.classic?221:0));
    }
    private int roll(int n) { return random.nextInt(n); }
    private void rect(int mid,int w,int h) {
        for(int y=-h;y<=h;y++) for(int x=-w;x<=w;x++) {
            int c=mid+x+W*y;
            if (x(c)>0 && x(c)<W-1 && y(c)>0 && y(c)<H-1) b.tile[c]=FLOOR;
        }
    }
    private void link(int a,int z) {
        boolean across = Math.abs(x(a)-x(z))>Math.abs(y(a)-y(z));
        int middle=across? at((x(a)+x(z))/2,y(a)) : at(x(a),(y(a)+y(z))/2);
        int bend=across?at(x(middle),y(z)):at(x(z),y(middle));
        for (int target : new int[]{middle,bend,z}) {
            while (a!=target) {
                b.tile[a]=FLOOR;
                a+=Integer.signum(x(target)-x(a))+W*Integer.signum(y(target)-y(a));
            }
        }
    }
    private int empty(int mid, int radius) {
        for (int i=0;i<100;i++) {
            int c=mid+roll(radius*2+1)-radius+W*(roll(radius*2+1)-radius);
            if (c!=mid && b.tile[c]==FLOOR && run.enemy(c)==null && c!=run.p) return c;
        }
        throw new IllegalStateException("Room is full");
    }
    private void enemy(int type, int c) { run.enemies.add(new Enemy(type,c,run.depth)); }
    void create() {
        run.enemies.clear();
        run.runes=0;
        if (run.depth==run.limit()) throne(); else chambers();
        for (int c=W+1;c<SIZE-W-1;c++) {
            if (b.tile[c]!=ROCK || x(c)==0 || x(c)==W-1 || !b.open(c+W)) continue;
            if (b.tile[c+W]==POOL) b.tile[c]=FALL;
            else if (roll(6)==0) b.tile[c]=roll(4)==0?FLAG:TORCH;
        }
        b.reveal(run.p);
    }
    private void chambers() {
        run.p=at(14,23);
        for (int i=0;i<9;i++) {
            int mid=at(5+9*(i%3)+roll(3)-1,5+9*(i/3)+roll(3)-1);
            if (i==7) mid=run.p;
            rooms[i]=mid;
            rect(mid,i==7?4:2+roll(2),i==7?4:2+roll(2));
            if (i%3!=0) link(rooms[i-1],mid);
        }
        for (int band=0;band<2;band++) {
            int gap=roll(5);
            for (int i=band*3;i<band*3+3;i++) if (i%3!=gap) link(rooms[i],rooms[i+3]);
        }

        int stair=roll(3);
        b.tile[rooms[stair]]=STAIRS;
        int left=stair==0?3:3*roll(2), right=stair==2?5:2+3*roll(2);
        b.tile[rooms[left]]=run.classic?CHEST:RUNE;
        b.tile[rooms[right]]=run.classic?CHEST:RUNE;
        b.tile[rooms[4]]=WELL;
        b.tile[rooms[roll(2)==0?6:8]]=CHEST;

        int[] set=ROSTER[Math.min(3,run.depth-1)];
        for (int i=0;i<9;i++) if(i!=7) {
            int m=rooms[i];
            int d=roll(2)==1?1:-1, h=roll(2)==1?W:-W;
            b.tile[m+d+h]=COLUMN;
            if (roll(2)==1) b.tile[m-d-h]=COLUMN;
            b.tile[m-2*d+h*2]=POOL;
            b.tile[m-d+h*2]=POOL;
            b.tile[empty(m,2)]=SPIKES;
            if (i==left || i==right || i==stair) {
                enemy(run.depth==1?BOW:run.depth==2?MAUL:run.depth==3?IMP:WISP,empty(m,2));
            } else if (roll(3)==0) b.tile[empty(m,2)]=CHEST;
            enemy(set[roll(set.length)],empty(m,2));
            if (run.depth>1 && (i==4 || i==stair || roll(5)==0)) enemy(set[roll(set.length)],empty(m,2));
        }

        // The opening is a real room. Every starting kit can try its signature move on turn one.
        int m=run.p;
        b.tile[m-2-2*W]=COLUMN;
        b.tile[m-3-3*W]=b.tile[m-2-3*W]=b.tile[m-3-4*W]=b.tile[m-2-4*W]=POOL;
        b.tile[m-1-4*W]=b.tile[m+2-4*W]=b.tile[m+3-3*W]=POOL;
        b.tile[m+3+2*W]=CHEST;
        b.tile[m+W*3-3]=b.tile[m+W*3-2]=POOL;
        b.tile[m+W*4-2]=b.tile[m+W*4-1]=b.tile[m+W*4-3]=POOL;
        b.tile[m-2+2*W]=FALL;
        b.tile[m+2-W*3]=COLUMN;
        if(run.depth==2 || run.depth==6) {
            b.tile[m+W*3+1]=b.tile[m+W*2+1]=COLUMN;
            b.tile[m-2*W-1]=b.tile[m-2*W]=b.tile[m-2*W+1]=POOL;
        } else if(run.depth==3 || run.depth==7) {
            b.tile[m-W*2+2]=b.tile[m+W*3]=COLUMN;
            b.tile[m-W-1]=b.tile[m+W+2]=SPIKES;
        } else if(run.depth>3) {
            b.tile[m+W*2+2]=b.tile[m-W*2+2]=COLUMN;
            b.tile[m-3-W]=b.tile[m+2*W-1]=SPIKES;
        }
        int side=run.depth==1 || roll(2)==0 ? 1:-1;
        b.tile[m+3*side]=SPIKES;
        b.tile[m-4*W+3]=POOL;
        for(int off:new int[]{-3-W*5,3-W*5, -3+W*5, 3+W*5}) if(b.tile[m+off]==ROCK)b.tile[m+off]=TORCH;
        if (b.tile[m-W*5-2]==ROCK) b.tile[m-W*5-2]=FALL;
        if (b.tile[m-W*5+2]==ROCK) b.tile[m-W*5+2]=FLAG;
        if (b.tile[m+W*5-1]==ROCK) b.tile[m+W*5-1]=FLAG;
        if (b.tile[m-5-W]==ROCK) b.tile[m-5-W]=TORCH;
        if (b.tile[m+5+W]==ROCK) b.tile[m+5+W]=TORCH;
        enemy(run.depth==1?GEL:set[roll(set.length)],m+side);
        enemy(run.depth<3?BAT:PIKE,m-W*4+1);
    }
    private void throne() {
        int m=at(14,14);
        rect(m,7,6); rect(m,5,8);
        run.p=m+5*W;
        for(int sign:new int[]{1,-1}) {
            b.tile[m+4*sign+W*5]=CHEST;
            b.tile[m+5*sign]=WELL;
            for(int axis:new int[]{1,-1}) {
                b.tile[m+3*sign+W*axis*3]=COLUMN;
                b.tile[m+2*sign+W*axis*2]=SPIKES;
                b.tile[m+(5+roll(2))*sign+W*axis*3]=POOL;
                b.tile[m+sign*3+W*axis*7]=POOL;
                b.tile[m+sign*3+W*axis*8]=POOL;
            }
            b.tile[m+W*9+sign*3]=TORCH;
        }
        enemy(KING,m-W);
        enemy(BAT,m+4); enemy(BAT,m-4);
    }
}
