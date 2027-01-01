package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Enemy.*;

/** Marked attacks always resolve against the old target, after one complete player action. */
public final class Monsters {
    private Monsters() {}

    public static IntArray area(Run r,Enemy e) {
        IntArray out=new IntArray();
        // Pending aims remain in the save, but no attacks resolve after play ends.
        if (!r.playing() || e.aim<0) return out;
        if (e.type==KING && e.pattern==0 && e.stage>0) {
            // Late in the fight, break both axes of a telegraphed cross.
            for(int d: new int[]{-1,1,-W,W}) {
                int c=e.aim;
                for(int i=0;i<5;i++) {
                    if (!r.board.open(c)) break;
                    if(!out.contains(c)) out.add(c);
                    c+=d;
                }
            }
        } else if (e.type==BOW || e.type==PIKE || e.type==KING && e.pattern==0) {
            for(int i=1;i<=SIGHT;i++) {
                int c=onRay(e.p,e.aim,i);
                if (!r.board.open(c) || !r.board.clear(e.p,c)) break;
                out.add(c);
            }
        } else {
            for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
                int c=at(x(e.aim)+i,y(e.aim)+j);
                if (!r.board.open(c) || !r.board.clear(e.aim,c)) continue;
                if (e.type==MAUL || e.pattern==2 || i*j==0) out.add(c);
            }
        }
        return out;
    }

    static void advance(Run r) {
        int count=r.enemies.size();
        for (int i=0;i<count && r.hp>0 && r.playing();i++) {
            Enemy e=r.enemies.get(i);
            if(e.hp==0) continue;
            if (e.burn>0 && r.board.tile[e.p]!=POOL) {
                // Fresh burns begin ticking after the foe's first response.
                boolean fresh=false;
                if (r.lastPlan!=null) for (Attack.Hit h:r.lastPlan.hits) if (h.enemy==e && h.burn>0) fresh=true;
                if (!fresh) {
                    e.burn--; r.hit(e,2);
                    if (e.hp==0) continue;
                }
            }
            if (!e.ready()) { e.stun--; e.aim=-1; continue; }
            boolean pinned=e.pin>0;
            if(pinned) e.pin--;
            if (e.aim>=0) {
                if (area(r,e).contains(r.p)) r.hurt(e.damage,e.name());
                e.aim=-1; e.recovery=1;
                continue;
            }
            if (r.board.visible[e.p]) e.alert=3;
            else if (e.alert>0) e.alert--;
            else continue;
            int dist=distance(e.p,r.p);
            if (e.type==KING && (e.stage==0 && e.hp*3<=e.max*2 || e.stage==1 && e.hp*3<=e.max)) {
                e.stage++;
                summon(r,e);
                r.log="The King calls his sentries!";
                continue;
            }
            int reach=reach(e.type);
            if (e.recovery>0) {
                e.recovery--;
                if (!pinned && dist>1 && (e.type==KING || dist>reach)) approach(r,e);
                continue;
            }
            if (reach>0 && dist<=reach && r.board.visible[e.p]) {
                e.aim=e.type==MAUL?e.p:r.p;
                if (e.type==KING) {
                    e.pattern=(e.pattern+1)%3;
                    // A full square centered on the hero cannot be escaped in one step.
                    if (e.pattern==2 && dist==1) e.aim=e.p;
                    else if (e.pattern==2) e.pattern=0;
                }
                r.stop=true;
                continue;
            }
            if (dist==1 && r.board.adjacent(e.p,r.p)) {
                r.hurt(e.damage,e.name());
                if (e.type==WISP) r.focus=Math.max(0,r.focus-1);
            } else if (!pinned) approach(r,e);
        }
    }
    private static int reach(int type) {
        switch(type) {
            case BOW: return 6;
            case MAUL: return 1;
            case IMP: return 4;
            case PIKE: return 2;
            case KING: return 7;
            default: return 0;
        }
    }
    private static void approach(Run r,Enemy e) {
        boolean[] blocked=new boolean[SIZE];
        for(Enemy other:r.enemies) if (other!=e && other.hp>0) blocked[other.p]=true;
        IntArray path=r.board.path(e.p,r.p,blocked,false);
        if (path.size<2) return;
        e.p=path.first();
        if (r.board.tile[e.p]==SPIKES) {
            r.board.tile[e.p]=FLOOR;
            r.hit(e,Run.TRAP);
        }
        if (r.board.tile[e.p]==POOL) e.burn=0;
    }
    private static void summon(Run r,Enemy boss) {
        int left=2;
        for(int d:STEPS) {
            int c=boss.p+2*d;
            if (r.board.open(c) && c!=r.p && r.enemy(c)==null && r.board.tile[c]!=SPIKES) {
                r.enemies.add(new Enemy(boss.stage==1?PIKE:left==2?WISP:BAT,c,r.depth));
                if (--left==0) return;
            }
        }
    }
}
