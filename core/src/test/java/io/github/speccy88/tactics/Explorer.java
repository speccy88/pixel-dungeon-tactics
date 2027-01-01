package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.ArrayList;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Enemy.*;

/**
 * Test player. It knows the room layout to limit variance in traversal, but
 * fights only visible enemies, using legal commands and the actual previews.
 * No fixture editing, invulnerability, free moves or skipping floors.
 */
final class Explorer {
    Run r;
    final int[] builds;
    final int[] turns=new int[8];
    final ArrayList<String> actions=new ArrayList<>();
    final ArrayList<String> checkpoints=new ArrayList<>();
    boolean verbose;
    int[] visits=new int[SIZE];
    int warnings, dodges, potions, turnsAtSave, bombs;
    private int last=-1;

    Explorer(int seed,int hero,boolean classic,int... choices) {
        r=new Run(seed,hero,classic);
        builds=choices.length>0?choices:new int[]{1,3,6,10};
    }
    void fail(String reason) {
        throw new AssertionError(r.seed+" / hero "+r.hero+" / floor "+r.depth+" / turn "+r.turn+" "+reason);
    }
    private void record(String op,int a) {
        actions.add(op+" "+a);
        if(verbose) System.out.printf("f%d t%d at %d,%d hp %d -> %s %d [%s]%n",r.depth,r.turn,x(r.p),y(r.p),r.hp,op,a,r.log);
    }
    boolean act(String op,int a) {
        if(a<0) return false;
        int p=r.p;
        boolean ok;
        switch(op) {
            case "walk": ok=r.walk(a,false);break;
            case "risk": ok=r.walk(a,true);break;
            case "attack": ok=r.attack(0,a);break;
            case "cast": ok=r.attack(1,a);break;
            case "bomb": ok=r.attack(2,a); if(ok) bombs++;break;
            case "upgrade": ok=r.choose(a);break;
            case "descend": ok=r.descend();break;
            default: ok=r.use(op); if(ok && op.equals("heal")) potions++;
        }
        if(ok) {
            if(op.equals("upgrade") || op.equals("descend") || op.equals("attack") || op.equals("cast") || op.equals("bomb"))
                Arrays.fill(visits,0);
            last=p; visits[r.p]++; record(op,a);
        }
        return ok;
    }
    private IntArray path(int c,boolean safe) {
        boolean[] blocked=new boolean[SIZE];
        for (int i=0;i<SIZE;i++) if(safe && r.board.tile[i]==SPIKES) blocked[i]=true;
        for (Enemy e:r.enemies) if(r.board.visible[e.p]) blocked[e.p]=true;
        return r.board.path(r.p,c,blocked,false);
    }
    int goal() {
        int best=-1,score=10000;
        for(int c=0;c<SIZE;c++) {
            char t=r.board.tile[c];
            if (t!=(r.unlocked()?STAIRS:RUNE)) continue;
            IntArray path=path(c,true);
            if(path.size>0 && path.size<score) {
                best=c; score=path.size;
            }
        }
        return best;
    }
    private int dodge(Enemy near) {
        int score=-100000, best=-1;
        for(int step:STEPS) {
            int c=r.p+step;
            if(!r.board.adjacent(r.p,c) || !r.board.seen[c] || r.enemy(c)!=null || r.board.tile[c]==SPIKES || r.danger(c))continue;
            int dist=near==null?0:distance(c,near.p);
            int value=(r.hero==0?-dist:Math.min(dist,3))*10-(c==last?2:0);
            if (r.board.tile[c]==WELL) value+=12;
            value-=visits[c]*10;
            if(value>score) {best=c;score=value;}
        }
        return best;
    }
    private boolean walkTo(int goal) {
        if(goal<0) return false;
        IntArray path=path(goal,true);
        return path.size>0 && act("walk",path.first());
    }
    void step() {
        if(r.state==Run.CHOICE) { if(!act("upgrade",builds[r.depth-1])) fail("choice"); return; }
        if(r.board.tile[r.p]==STAIRS && r.unlocked() && act("descend",0)) return;
        Enemy near=null, shoot=null;
        int closest=999;
        for (Enemy e:r.enemies) if(r.board.visible[e.p]) {
            if(distance(r.p,e.p)<closest) {closest=distance(r.p,e.p);near=e;}
            if ((shoot==null || shoot.hp>e.hp) && new Attack(r,0,e.p).valid()) shoot=e;
        }
        if(r.danger(r.p) && visits[r.p]<2) {
            warnings++;
            if (act("walk",dodge(near))) {dodges++;return;}
        }
        if (r.classic && near==null && (r.rations==0 || r.potions==0)) {
            for (int i=0;i<SIZE;i++) if(r.board.tile[i]==CHEST && distance(i,r.p)<6 && walkTo(i)) return;
        }
        if (r.classic && r.food<28 && (r.depth<r.limit() || r.food==0 || near==null) && act("eat",0)) return;
        // If no safe dodge exists, count adjacent attackers as well as the
        // marked tiles. Spending a partly effective tonic can prevent a KO.
        int incoming=r.warningDamage(r.p);
        for(Enemy e:r.enemies) {
            if ((e.type==WISP || e.type==GEL || e.type==BAT) && e.ready()
                    && r.board.visible[e.p] && r.board.adjacent(e.p,r.p)) incoming+=e.damage;
        }
        if ((r.hp<=Math.min(r.max-15,15) || incoming>=r.hp+r.guardAfterDecay()) && act("heal",0)) return;
        if (near!=null) {
            if (r.cooldown==0 && r.focus>=1) {
                int best=-1,score=-1;
                for(Enemy e:r.enemies) if(r.board.visible[e.p]) {
                    Attack a=new Attack(r,1,e.p);
                    if(!a.valid()) continue;
                    int value=0;
                    for(Attack.Hit h:a.hits) value+=Math.min(h.enemy.hp,h.damage)+(h.damage>=h.enemy.hp?5:0);
                    if(value>score) {best=e.p;score=value;}
                }
                if (act("cast",best))return;
            }
            if (r.bombs>0 && (near.type==KING || near.hp>=8 && (shoot==null || closest<=2)) && act("bomb",near.p)) return;
            if (shoot!=null && act("attack",shoot.p)) return;
            if (walkTo(near.p))return;
            // A melee-only build can get trapped in a dodge cycle against
            // repeated volleys. Take one survivable hit to close the gap.
            if (visits[r.p]>=3) {
                IntArray toward=path(near.p,false);
                if(!toward.isEmpty()) {
                    int c=toward.first();
                    int cost=r.warningDamage(c)+(r.board.tile[c]==SPIKES?Run.TRAP:0);
                    if (cost>0 && cost<r.hp && act("risk",c))return;
                }
            }
            if (act("walk",dodge(near)))return;
            act("wait",0);return;
        }
        int goal=goal();
        if(goal<0 && r.depth==r.limit()) {
            for (Enemy e:r.enemies) if (e.type==KING) goal=e.p;
        }
        if(visits[r.p]>=3 && act("walk",dodge(null))) return;
        if(walkTo(goal)) return;
        if (r.board.tile[r.p]==STAIRS && r.unlocked()) {act("descend",0); return;}
        if (act("walk",dodge(null))) return;
        act("wait",0);
    }
    Run play(boolean verify) {
        while(r.playing() || r.state==Run.CHOICE) {
            if(r.turn>=1000) break;
            int d=r.depth, t=r.turn;
            step();
            turns[d-1]+=r.turn-t;
            if(verify) {
                String snapshot=Save.write(r);
                checkpoints.add(snapshot);
                Run loaded=Save.read(snapshot);
                if (!snapshot.equals(Save.write(loaded))) fail("round trip");
                if (r.depth==3 && r.cooldown>0 && turnsAtSave==0) {
                    turnsAtSave=r.turn;
                    r=loaded;
                }
            }
        }
        return r;
    }
    public static void main(String[] args) throws IOException {
        int count=Integer.parseInt(args[0]),start=Integer.parseInt(args[1]);
        boolean classic="classic".equals(args[2]);
        for(int h=0;h<3;h++) {
            int wins=0,stuck=0,steps=0,losses=0;
            int[] reached=new int[9];
            for(int i=0;i<count;i++) {
                int preset=Integer.getInteger("tactics.build",0);
                int[][] tests={{1,3,6,10},{0,3,6,9},{1,4,7,10},{2,5,8,11},{0,3,7,9}};
                Explorer agent=new Explorer(start+i,h,classic,tests[preset]);
                agent.verbose=count==1 && args.length>3 && args[3].equals("verbose");
                Run result=agent.play(count==1);
                reached[result.depth]++;
                if (result.state==Run.VICTORY) { wins++; steps+=result.turn; }
                else if (result.turn>=1000) {
                    stuck++;
                    System.out.printf("Route budget exceeded on seed %d hero %d at floor %d cell %d%n",result.seed,h,result.depth,result.p);
                }
                else losses++;
                if (count==1) {
                    System.out.printf("seed %d hero %d state %d hp %d depth %d turns %d kills %d skills %d dodges %d/%d potions %d bombs %d resume %d floors %s%n",
                        result.seed,h,result.state,result.hp,result.depth,result.turn,result.kills,result.skills,agent.dodges,agent.warnings,agent.potions,agent.bombs,agent.turnsAtSave,Arrays.toString(agent.turns));
                    if (args.length>3 && !agent.verbose) {
                        Files.write(Path.of(args[3]+"-"+h+".txt"),agent.actions);
                        Files.write(Path.of(args[3]+"-"+h+".jsonl"),agent.checkpoints);
                    }
                }
            }
            System.out.printf("hero %d wins %d losses %d stuck %d average win turns %d last floors %s%n",
                h,wins,losses,stuck,steps/Math.max(1,wins),Arrays.toString(reached));
        }
    }
}
