package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import java.util.ArrayList;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Builds.*;
import static io.github.speccy88.tactics.Enemy.*;

/** One deterministic game. Commands either finish a whole turn synchronously or spend nothing. */
public final class Run {
    public static final int PLAY=0, CHOICE=1, VICTORY=2, DEFEAT=3, TRAP=7;
    static final int GUARD_CAP=12;
    public final int seed,hero;
    public final boolean classic;
    public final ArrayList<Enemy> enemies=new ArrayList<>();
    public Board board;
    public int facing=Facing.SE;
    public int p,depth=1,turn,hp,max,guard,focus=3,cooldown,food=85,rations,potions=2,bombs=1,
        kills,treasures,skills,weapon,talents,runes,state;
    // Transient presentation and travel flags deliberately never enter a save.
    public String log="";
    public boolean stop;
    public int lastStrike=-1, lastMode=-1, damageTaken;
    public Attack lastPlan;

    public Run(int seed,int hero,boolean classic) {
        if (seed<1 || seed>999999999 || hero<0 || hero>2) throw new IllegalArgumentException();
        this.seed=seed; this.hero=hero; this.classic=classic;
        max=hp=health(hero);
        rations=classic?1:0;
        generate();
    }
    public int limit() { return classic?8:5; }
    public int savedDepthRank() { return classic ? (depth-1)/2 : depth/3; }
    public boolean playing() { return state==PLAY; }
    public boolean has(int talent) { return (talents & (1<<talent))!=0; }
    public Enemy enemy(int cell) {
        for (Enemy e:enemies) if (e.p==cell && e.hp>0) return e;
        return null;
    }
    public boolean threats() {
        for (Enemy e:enemies) if(e.hp>0 && (board.visible[e.p] || e.aim>=0)) return true;
        return false;
    }
    public boolean danger(int c) {
        for (Enemy e:enemies) if (e.hp>0 && e.aim>=0 && Monsters.area(this,e).contains(c)) return true;
        return false;
    }
    public int warningDamage(int c) {
        int n=0;
        for (Enemy e:enemies) if (e.hp>0 && e.aim>=0 && Monsters.area(this,e).contains(c)) n+=e.damage;
        return n;
    }
    public IntArray path(int to) {
        boolean[] blocked=new boolean[SIZE];
        for (Enemy e:enemies) {
            if(board.visible[e.p]) blocked[e.p]=true;
            if(e.aim>=0) for(int i:Monsters.area(this,e).toArray()) blocked[i]=true;
        }
        return board.path(p,to,blocked,true);
    }
    public boolean unlocked() { return classic || runes>=2; }

    private void generate() {
        new FloorBuilder(this).create();
        weapon=savedDepthRank();
        state=PLAY;
        log=depth==limit()?"Defeat the Drowned King.":classic?"Find the golden stairs.":"Light both seals. Find the stairs.";
        stop=true;
    }
    int guardAfterDecay() { return Math.max(0,guard-1); }
    private void begin() {
        stop=threats();
        damageTaken=0;
        lastStrike=lastMode=-1;
        lastPlan=null;
        log="";
        guard=guardAfterDecay();
    }
    private void finish(boolean cast) {
        turn++;
        if (!cast) {
            focus=Math.min(3,focus+1);
            cooldown=Math.max(0,cooldown-1);
        }
        // The killing blow ends combat before an end-of-turn hunger tick.
        if (classic && state==PLAY) {
            food=Math.max(0,food-1);
            if (food==0 && turn%3==0) {
                hp=Math.max(0,hp-1);
                log="Starving. Eat a ration in Pack.";
            }
        }
        boolean hazard=board.reveal(p);
        if (hp>0 && state==PLAY) Monsters.advance(this);
        enemies.removeIf(e->e.hp<=0);
        if (hp<=0) {
            hp=0;
            state=DEFEAT;
        }
        if (state!=PLAY || damageTaken>0 || threats() || hazard) stop=true;
        if (hazard && log.isEmpty()) log="Spikes ahead.";
        if (log.isEmpty() && stop && threats()) log="A foe is in sight.";
    }
    void hurt(int amount,String by) {
        int blocked=Math.min(amount,guard);
        guard-=blocked;
        int dealt=amount-blocked;
        hp=Math.max(0,hp-dealt);
        damageTaken+=dealt;
        stop=true;
        if (hp==0) log="Felled by "+by+".";
        else if (dealt>0) log=by+" hit you for "+dealt+".";
        else if (log.isEmpty()) log="Your guard held.";
    }
    void hit(Enemy e,int amount) {
        if (e.hp<=0) return;
        e.hp=Math.max(0,e.hp-amount);
        if (e.hp==0) {
            kills++;
            if (has(LEECH)) hp=Math.min(max,hp+1);
            if(e.type==KING) { state=VICTORY; log="The tide has turned."; }
        }
    }

    public boolean attack(int mode,int target) {
        if(mode<0 || mode>Attack.POT) return false;
        Attack plan=new Attack(this,mode,target);
        if (!plan.valid()) return false;
        begin();
        facing=Facing.toward(p,target,facing);
        lastPlan=plan;
        lastMode=mode;
        lastStrike=target;
        int before=kills;
        guard+=plan.guard;
        focus-=plan.cost;
        if (mode==Attack.SKILL) { cooldown=plan.cooldown; skills++; }
        if (mode==Attack.POT) bombs--;
        int total=0;
        for (Attack.Hit h:plan.hits) {
            Enemy e=h.enemy;
            if (plan.landing>=0 && h.origin==target) e.p=plan.landing;
            if (h.trap>=0) board.tile[h.trap]=FLOOR;
            e.pin=Math.max(e.pin,h.pin);
            e.stun=Math.max(e.stun,h.stun);
            if (e.stun>0 || e.p!=h.origin) e.aim=-1;
            if (board.tile[e.p]==POOL) e.burn=0;
            else e.burn=Math.max(e.burn,h.burn);
            hit(e,h.damage);
            total+=h.damage;
        }
        if (state==PLAY) {
            String name=mode==Attack.BASIC?"Strike":SKILL[mode==Attack.POT?3:hero];
            log=name+" dealt "+total+"."+(kills>before?" "+(kills-before)+" down.":"");
        }
        finish(mode==Attack.SKILL);
        return true;
    }

    public boolean walk(int to,boolean acceptHazard) {
        if (!playing() || !board.adjacent(p,to) || enemy(to)!=null || !board.seen[to]
            || (!acceptHazard && (board.tile[to]==SPIKES || danger(to)))) return false;
        begin();
        facing=Facing.toward(p,to,facing);
        p=to;
        switch (board.tile[p]) {
            case SPIKES:
                board.tile[p]=FLOOR;
                hurt(TRAP,"Spikes");
                break;
            case CHEST:
                board.tile[p]=OPEN;
                treasures++;
                stop=true;
                if (classic) {
                    rations++; potions++;
                    log="Found a ration and a tonic.";
                } else if (treasures%2==1) {
                    bombs++; log="Found a fire pot. Open Pack to aim.";
                } else { potions++; log="Found a healing tonic."; }
                break;
            case RUNE:
                board.tile[p]=SPENT;
                runes++;
                focus=3;
                guard=Math.min(GUARD_CAP,guard+3);
                stop=true;
                log=runes==2?"Seals lit. The stairs are open.":"First seal lit. One more to go.";
                break;
            case WELL:
                if (hp<max) {
                    board.tile[p]=DRY;
                    hp=Math.min(max,hp+12); stop=true;
                    log="Spring water restores health.";
                }
                break;
            case STAIRS:
                log=unlocked()?"Stairs reached.":"Light both seals first.";
                stop=true;
                break;
            default: break;
        }
        finish(false);
        return true;
    }
    public boolean use(String action) {
        if (!playing()) return false;
        switch(action) {
            case "wait": begin(); focus=Math.min(3,focus+1); guard=Math.min(GUARD_CAP,guard+1); log="You brace for a turn."; break;
            case "heal":
                if (potions<=0 || hp==max) return false;
                begin(); potions--; hp=Math.min(max,hp+15); log="You drink a tonic."; break;
            case "eat":
                if (!classic || rations<=0 || food>=95) return false;
                begin(); rations--; food=100; hp=Math.min(max,hp+4); log="You eat a ration."; break;
            default: return false;
        }
        finish(false);
        return true;
    }
    public boolean descend() {
        if (!playing() || depth>=limit() || board.tile[p]!=STAIRS || !unlocked()) return false;
        if (!classic) state=CHOICE;
        else advance();
        return true;
    }
    public boolean choose(int id) {
        if (state!=CHOICE || classic || id<(depth-1)*3 || id>=depth*3) return false;
        talents|=1<<id;
        if (id==SHELL) { max+=8; hp+=8; }
        advance();
        return true;
    }
    private void advance() {
        begin();
        depth++;
        focus=3; cooldown=0; guard=0;
        if (classic) {
            hp=Math.min(max,hp+5);
        } else {
            hp=Math.min(max,hp+8);
            potions=Math.max(1,potions);
        }
        generate();
    }
}
