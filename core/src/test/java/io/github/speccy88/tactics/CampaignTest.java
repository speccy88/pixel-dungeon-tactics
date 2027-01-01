package io.github.speccy88.tactics;

import java.util.Arrays;
import org.junit.Test;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Enemy.*;
import static org.junit.Assert.*;

public class CampaignTest {
    @Test public void pendingAttacksDisappearWhenTheKingFalls() {
        Run r=new Run(42,0,false);
        r.enemies.clear();
        Enemy boss=new Enemy(KING,r.p+1,5);
        boss.hp=1;
        Enemy lancer=new Enemy(PIKE,r.p-W,5);
        r.enemies.add(boss);
        r.enemies.add(lancer);
        lancer.aim=r.p;
        assertEquals(lancer.damage,r.warningDamage(r.p));
        assertTrue(r.attack(Attack.BASIC,boss.p));
        assertEquals(Run.VICTORY,r.state);
        assertEquals(r.max,r.hp);
        assertFalse(r.danger(r.p));
        assertEquals(0,r.warningDamage(r.p));
    }
    @Test public void snareWireWorksOnMeleeBuildsAndKeepsLongerRanges() {
        for (int hero=0;hero<3;hero++) for (int pick=0;pick<3;pick++) {
            Run r=new Run(42,hero,false);
            r.talents=1<<pick;
            int before=Attack.reach(r,Attack.BASIC);
            int skill=Attack.reach(r,Attack.SKILL);
            r.talents|=1<<Builds.PIN;
            assertEquals(Math.max(3,before),Attack.reach(r,Attack.BASIC));
            assertEquals(skill,Attack.reach(r,Attack.SKILL));
            r.enemies.clear();
            int target=r.p+3;
            r.board.tile[target]=FLOOR;
            Enemy guard=new Enemy(MAUL,target,4);
            r.enemies.add(guard);
            Attack shot=new Attack(r,Attack.BASIC,target);
            assertTrue(shot.valid());
            assertEquals(1,shot.hits.get(0).pin);
            assertTrue(r.attack(Attack.BASIC,target));
            assertEquals(target,guard.p);
            assertTrue(r.use("wait"));
            assertEquals(2,distance(guard.p,r.p));
            assertEquals(0,new Attack(r,Attack.BASIC,guard.p).hits.get(0).pin);
        }
        Run classic=new Run(42,0,true);
        assertEquals(1,Attack.reach(classic,Attack.BASIC));
        classic.depth=4;
        assertEquals(2,Attack.reach(classic,Attack.BASIC));
    }
    @Test public void guardPreviewAccountsForDecayAndCapacity() {
        for (int guard=0;guard<=12;guard++) {
            Run r=new Run(42,0,false);
            r.talents=1<<Builds.SHELL | 1<<Builds.OATH;
            r.guard=guard;
            Attack ram=new Attack(r,Attack.SKILL,r.p+1);
            int start=Math.max(0,guard-1);
            assertEquals(Math.min(8,12-start),ram.guard);
            assertEquals(guard,r.guard);
            assertTrue(r.attack(Attack.SKILL,r.p+1));
            assertEquals(start+ram.guard,r.guard);
        }
    }
    @Test public void playEveryClassInBothModesResumeAndFinish() {
        for (boolean classic:new boolean[]{false,true}) for(int h=0;h<3;h++) {
            Explorer agent=new Explorer(42,h,classic);
            Run r=agent.play(true); // round trip at every boundary and replace the actor graph on floor three
            assertTrue(agent.turnsAtSave>0);
            assertTrue(r.turn>agent.turnsAtSave);
            assertEquals(Run.VICTORY,r.state);
            assertEquals(classic?8:5,r.depth);
            assertTrue(r.kills>20 && r.skills>10 && agent.dodges>5);
            for(int i=0;i<r.depth;i++) assertTrue(agent.turns[i]>0);
            assertEquals(classic?0:4,Integer.bitCount(r.talents));
            if (classic) assertTrue(agent.actions.contains("eat 0"));
            else assertEquals(85,r.food);
            Explorer control=new Explorer(42,h,classic);
            assertEquals(Save.write(r),Save.write(control.play(false)));
            assertEquals(agent.actions,control.actions);
        }
    }
    @Test public void restoredTalentsKeepIdentityAndStatsOnEveryFloor() {
        for(int col=0;col<3;col++) {
            Explorer agent=new Explorer(42,1,false,col,col+3,col+6,col+9);
            int flags=0;
            for(int i=0;i<4;i++) {
                while (agent.r.playing() && agent.r.turn<900) agent.step();
                assertEquals(Run.CHOICE,agent.r.state);
                agent.r=Save.read(Save.write(agent.r));
                assertFalse(agent.r.choose((i+1)*3));
                agent.step();
                flags|=1<<(3*i+col);
                Run loaded=Save.read(Save.write(agent.r));
                assertEquals(flags,loaded.talents);
                assertEquals(31+((i>=1 && col==0)?8:0),loaded.max);
                assertEquals(col==1?7:5,Attack.reach(loaded,Attack.BASIC));
                Attack plan=new Attack(loaded,1,-1);
                assertEquals(col==2 && i>=2?1:2,plan.cost);
                assertEquals(col==2 && i>=2?2:3,plan.cooldown);
                agent.r=loaded;
            }
        }
    }
    @Test public void previewMustMatchAndCanBeConsumedExactlyOnce() {
        Session s=new Session();
        s.dispatch("new",42,0,"expedition");
        int target=s.run.p+1;
        String before=s.dispatch("save",0,0,"");
        s.dispatch("preview",1,target,"");
        s.dispatch("cancel",0,0,"");
        assertEquals("",s.dispatch("commit",1,target,""));
        s.dispatch("preview",1,target,"");
        assertEquals("",s.dispatch("commit",2,target,""));
        assertEquals("",s.dispatch("commit",1,target+1,""));
        assertEquals(before,s.dispatch("save",0,0,""));
        assertEquals("ok",s.dispatch("commit",1,target,""));
        assertEquals("",s.dispatch("commit",1,target,""));
        assertEquals(1,s.run.turn);
        assertEquals(1,s.run.kills);
    }
    @Test public void pinnedLineAndSplashAgreeWithPreview() {
        for(int hero=1;hero<=2;hero++) {
            Run r=new Run(42,hero,false);
            int z=r.p;
            r.enemies.clear();
            for(int offset:new int[]{1,2,1-W}) r.enemies.add(new Enemy(MAUL,z+offset,1));
            r.board.tile[z+2]=POOL;
            Attack plan=new Attack(r,Attack.SKILL,z+1);
            assertTrue(plan.valid());
            assertEquals(hero==1?2:3,plan.hits.size());
            assertTrue(r.attack(1,z+1));
            for(Attack.Hit h:plan.hits) {
                Enemy e=h.enemy;
                assertEquals(e.max-h.damage,e.hp);
                if(hero==1){assertEquals(h.pin-1,e.pin);assertEquals(e.p,h.origin);}
                else {assertEquals(h.origin==z+2?0:1,h.burn);assertEquals(h.burn,e.burn);}
            }
        }
    }
    @Test public void interruptedKingLosesTheWindupAndKeepsHisTile() {
        Run r=new Run(42,0,false);
        r.enemies.clear();
        Enemy king=new Enemy(KING,r.p+1,5);r.enemies.add(king);
        king.aim=r.p;
        assertTrue(r.danger(r.p));
        Attack plan=new Attack(r,Attack.SKILL,king.p);
        assertEquals(-1,plan.landing);assertEquals(1,plan.hits.get(0).stun);
        assertTrue(r.attack(1,king.p));assertEquals(r.p+1,king.p);
        assertFalse(r.danger(r.p));assertEquals(r.max,r.hp);
        assertEquals(king.max-plan.hits.get(0).damage,king.hp);
    }
    @Test public void travelStopsOnThreatAndRevealedSpikes() {
        for (boolean hazard:new boolean[]{false,true}) {
            Run r=new Run(42,1,false);
            r.enemies.clear();
            Arrays.fill(r.board.tile,FLOOR);
            Arrays.fill(r.board.seen,false);
            r.p=at(12,12);
            int z=r.p+8;
            if(hazard)r.board.tile[z]=SPIKES;
            else r.enemies.add(new Enemy(BAT,z,1));
            r.board.reveal(r.p);assertFalse(r.board.seen[z]);
            assertTrue(r.walk(r.p+1,false));
            assertTrue(r.stop);assertTrue(r.board.seen[z]);
        }
    }
    @Test public void starvationCannotUndoTheFinalKillingBlow() {
        Run r=new Run(42,1,true);
        r.depth=r.limit();
        new FloorBuilder(r).create();
        r.enemies.clear();
        Enemy king=new Enemy(KING,r.p-1,r.depth);
        king.hp=1;r.enemies.add(king);
        r.hp=1;r.food=0;r.turn=32;r.weapon=r.savedDepthRank();
        assertTrue(r.attack(0,king.p));
        assertEquals(Run.VICTORY,Save.read(Save.write(r)).state);
    }
    @Test public void raysUseTheSameTieRuleInEveryDirection() {
        int origin=at(14,14);
        assertEquals(at(13,14),onRay(origin,at(12,13),1));
        assertEquals(at(13,15),onRay(origin,at(12,15),1));
        assertEquals(at(14,13),onRay(origin,at(13,12),1));
    }
    @Test public void defeatIsTerminalAcrossReloads() {
        Run r=new Run(42,0,false);
        while(r.playing() && r.turn<100) assertTrue(r.use("wait"));
        assertEquals(Run.DEFEAT,r.state);
        Run dead=Save.read(Save.write(r));
        assertFalse(dead.use("heal"));assertFalse(dead.attack(1,dead.p+1));
        assertFalse(dead.walk(dead.p-1,true));assertEquals(Save.write(r),Save.write(dead));
    }
}
