package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import java.util.ArrayList;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Builds.*;

/** An immutable-in-use intent. Only this planner computes hit, knockback and trap results. */
public final class Attack {
    public static final int BASIC=0, SKILL=1, POT=2;
    public final int mode, target, range, cost, cooldown;
    public final IntArray cells=new IntArray(), trail=new IntArray();
    public final ArrayList<Hit> hits=new ArrayList<>();
    public int landing=-1, guard;
    public String problem="";

    public static final class Hit {
        public final Enemy enemy;
        public final int origin;
        public int damage, pin, burn, stun, trap=-1;
        Hit(Enemy e,int damage) { this.enemy=e; origin=e.p; this.damage=damage; }
    }

    public static int reach(Run r, int mode) {
        if (mode==POT) return 4;
        if (mode==SKILL) return r.hero==0 ? 1 : r.hero==1 ? 6 : 5;
        int basic=r.hero==0?(r.classic && r.depth>=3?2:1):r.hero==1?5:4;
        if (r.has(REACH)) basic+=2;
        // A Vanguard can take Snare wire without having chosen Long draw.
        if (r.has(PIN)) basic=Math.max(3,basic);
        return Math.min(7,basic);
    }

    public static boolean inRange(Run r, int mode, int target) {
        return Board.valid(target) && r.board.visible[target] && r.board.open(target)
            && target!=r.p && distance(r.p,target)<=reach(r,mode);
    }

    public Attack(Run r,int mode,int target) {
        this.mode=mode;
        this.target=target;
        range=reach(r,mode);
        cost=mode==SKILL ? (r.has(QUICK)?1:2) : 0;
        cooldown=mode==SKILL ? (r.has(QUICK)?2:3) : 0;
        if (!r.playing()) problem="Finish the current choice.";
        else if (mode==SKILL && r.cooldown>0) problem="Ready in "+r.cooldown+" turns.";
        else if (r.focus<cost) problem="Attack or wait to recover focus.";
        else if (mode==POT && r.bombs==0) problem="No fire pots left.";
        else if (!inRange(r,mode,target)) problem="Choose a visible tile in range.";
        else if ((mode==BASIC || mode==SKILL && r.hero==0) && r.enemy(target)==null) problem="Choose a foe.";
        if (!problem.isEmpty()) return;

        int d=distance(r.p,target);
        if (mode==BASIC) {
            for (int i=1;i<d;i++) {
                int c=onRay(r.p,target,i);
                if (r.board.visible[c] && r.enemy(c)!=null) {
                    problem="Another foe blocks the shot.";
                    return;
                }
            }
            cells.add(target);
        } else if (mode==SKILL && r.hero==1) {
            IntArray beam=r.board.beam(r.p,target,range);
            for (int i=0;i<beam.size;i++) {
                int c=beam.get(i);
                // A wall shadow can cover an intermediate tile on a clear
                // shot. Never light or hit that tile, or extend into fog.
                if (r.board.visible[c]) cells.add(c);
                else if (i>=d) break;
            }
        } else if (mode==POT || r.hero==2) {
            splash(r);
        } else cells.add(target);

        int directCount=cells.size;
        if (mode==SKILL && r.has(SPLASH)) splash(r);
        for(int i=0;i<cells.size;i++) {
            int c=cells.get(i);
            Enemy e=r.enemy(c);
            if (e==null || !r.board.visible[c]) continue;
            int distance=distance(r.p,c);
            int power;
            if (mode==POT) power=8;
            else if (mode==BASIC) {
                power=(r.hero==0?5:r.hero==1?4:4) + r.weapon;
                if (distance>1 && r.has(REACH)) power++;
                if (r.has(DEADEYE)) power+=distance>1?3:2;
                if (distance==1 && r.has(OATH)) power+=3;
            } else {
                power=(r.hero==0?6:r.hero==1?8:7)+r.weapon+(r.has(SUN)?5:0);
                if (i>=directCount) power=4;
                else if (r.has(SPLASH) && c!=target && distance(c,target)==1) power+=4;
            }
            if (r.has(FIRST) && e.hp==e.max) power+=3;
            Hit h=new Hit(e,power);
            hits.add(h);
            if (mode==SKILL && r.hero==1 && i<directCount) h.pin=2;
            if (mode==BASIC && distance>=3 && r.has(PIN)) h.pin=1;
            if (mode==POT || mode==SKILL && r.hero==2) h.burn=1;
            if (mode==SKILL && r.has(BURN)) h.burn+=2;
            if (distance==1 && r.has(OATH)) guard+=3;
            if (c==target && distance==1) {
                if (mode==SKILL && r.hero==0) {
                    // An anchored target absorbs the impact instead of moving.
                    if (e.type==Enemy.KING) { h.damage+=4; h.stun=1; }
                    else push(r,h,r.has(PUSH)?3:2);
                } else if (mode==BASIC && r.has(PUSH) && e.type!=Enemy.KING) push(r,h,1);
            }
            if (r.board.tile[landing>=0 && c==target ? landing:c]==POOL) h.burn=0;
        }
        if (mode==SKILL && r.hero==0) guard+=2;
        if (mode==SKILL && r.has(SHELL)) guard+=3;
        if (mode==BASIC && r.classic && r.hero==0) guard+=2;
        // The preview and the committed attack share the same turn-start decay and cap.
        guard=Math.min(guard,Run.GUARD_CAP-r.guardAfterDecay());
        if (hits.isEmpty()) problem="Aim at a visible foe.";
    }

    private void splash(Run r) {
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
            int c=at(x(target)+x,y(target)+y);
            if (c!=r.p && r.board.open(c) && r.board.visible[c] && r.board.clear(target,c)
                && !cells.contains(c)) cells.add(c);
        }
    }

    private void push(Run r,Hit h,int steps) {
        int delta=target-r.p;
        landing=target;
        for (int i=0;i<steps;i++) {
            int next=landing+delta;
            // Stop at the fog boundary without revealing a wall or an unseen actor.
            if (!Board.valid(next) || !r.board.visible[next]) break;
            if (!r.board.adjacent(landing,next) || r.enemy(next)!=null) {
                h.damage+=4;
                h.stun=1;
                break;
            }
            landing=next;
            h.pin=1; // Do not walk back off the predicted landing tile in the same response.
            trail.add(next);
            if (r.board.tile[next]==SPIKES) {
                h.trap=next;
                h.damage+=Run.TRAP;
                break;
            }
        }
    }

    public boolean valid() { return problem.isEmpty() && !hits.isEmpty(); }
}
