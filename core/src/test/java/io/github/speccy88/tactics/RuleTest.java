package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import org.junit.Test;
import java.util.HashSet;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Enemy.*;
import static org.junit.Assert.*;

public class RuleTest {
    @Test public void facingFollowsEachStepAndCommittedHitInBothModes() {
        int[] around={-W,1-W,1,W+1,W,W-1,-1,-1-W};
        for(boolean classic:new boolean[]{false,true}) for(int hero=0;hero<3;hero++) {
            for(int d=0;d<8;d++) {
                Run r=new Run(42,hero,classic);
                r.enemies.clear();
                int origin=r.p;
                assertTrue(r.walk(origin+around[d],false));
                assertEquals(d,r.facing);
                assertTrue(r.use("wait"));
                assertEquals(d,Save.read(Save.write(r)).facing);
                r.enemies.add(new Enemy(GEL,origin,1));
                assertFalse(r.walk(origin,false));
                assertTrue(new Attack(r,Attack.SKILL,origin).valid());
                assertEquals(d,r.facing);
                assertTrue(r.attack(Attack.SKILL,origin));
                assertEquals((d+4)%8,r.facing);
                assertEquals(r.facing,Save.read(Save.write(r)).facing);
            }
        }
        assertEquals(Facing.W,Facing.toward(at(10,10),at(5,11),Facing.E));
        assertEquals(Facing.SW,Facing.toward(at(10,10),at(6,12),Facing.E));
    }
    @Test public void oldAndNewFacingFieldsAreCanonical() {
        Run r=new Run(42,0,false);
        String classicPose=Save.write(r);
        assertFalse(classicPose.contains("facing"));
        assertEquals(Facing.SE,Save.read(classicPose).facing);
        assertEquals(classicPose,Save.write(Save.read(classicPose)));
        assertTrue(r.attack(Attack.BASIC,r.p+1));
        String next=Save.write(r);
        assertEquals(Facing.E,Save.read(next).facing);
        assertThrows(RuntimeException.class,()->Save.read(next.replace("\"facing\":2","\"facing\":9")));
    }
    @Test public void roomsAlwaysConnect() {
        HashSet<String> layouts=new HashSet<>();
        for(int seed=1;seed<=250;seed++) for(boolean classic:new boolean[]{false,true}) {
            Run r=new Run(seed,seed%3,classic);
            for(int f=1;f<=r.limit();f++) {
                r.depth=f;
                new FloorBuilder(r).create();
                Board b=r.board;
                layouts.add(new String(b.tile));
                HashSet<Integer> positions=new HashSet<>();
                for(Enemy e:r.enemies) {
                    assertTrue(b.open(e.p)); assertNotEquals(r.p,e.p); assertTrue(positions.add(e.p));
                }
                int n=0;
                for(int c=0;c<SIZE;c++) if(b.tile[c]==RUNE || b.tile[c]==STAIRS) {
                    n++;
                    assertTrue("stranded "+seed+" "+f+" "+c,b.path(r.p,c,null,false).size>0);
                }
                assertEquals(f==r.limit()?0:classic?1:3,n);
            }
        }
        assertTrue(layouts.size()>2500);
    }
    @Test public void spikesAndLandingAreTheSameInPreviewAndPlay() {
        Run r=new Run(38241,0,false);
        String start=Save.write(r);
        int p=r.p;
        Attack a=new Attack(r,Attack.SKILL,p+1);
        assertTrue(a.valid()); assertEquals(p+3,a.landing); assertEquals(p+3,a.hits.get(0).trap);
        assertEquals(13,a.hits.get(0).damage); assertEquals(2,a.cost);
        assertEquals(start,Save.write(r));
        assertTrue(r.attack(Attack.SKILL,p+1));
        assertEquals(1,r.kills); assertEquals(1,r.turn); assertEquals(FLOOR,r.board.tile[p+3]);
        assertEquals(1,r.focus); assertEquals(3,r.cooldown);
        assertFalse(r.attack(Attack.SKILL,p+1)); assertEquals(1,r.turn);
        Run restored=Save.read(Save.write(r));
        assertEquals(Save.write(r),Save.write(restored));
    }
    @Test public void allKitsReadyOnFirstTurnAndCancelIsFree() {
        for(int h=0;h<3;h++) {
            Run r=new Run(527,h,false);
            String before=Save.write(r);
            for(int t=0;t<SIZE;t++) {
                Attack a=new Attack(r,1,t);
                for(int c:a.cells.toArray()) assertTrue(r.board.visible[c]);
                if(!r.board.visible[t]) assertFalse(a.valid());
            }
            assertEquals(before,Save.write(r));
            assertTrue(r.attack(1,r.p+1)); assertEquals(1,r.turn);
            assertEquals(Save.write(r),Save.write(Save.read(Save.write(r))));
        }
    }
    @Test public void wallAndFogDoNotLeak() {
        Run r=new Run(65,0,false); r.enemies.clear();
        Enemy e=new Enemy(MAUL,r.p+1,1); r.enemies.add(e);
        r.board.tile[r.p+2]=COLUMN; r.board.reveal(r.p);
        Attack a=new Attack(r,1,e.p);
        assertEquals(r.p+1,a.landing); assertEquals(1,a.hits.get(0).stun);
        assertTrue(r.attack(1,e.p)); assertEquals(6,e.hp); assertEquals(-1,e.aim);
        r.board.visible[r.p+2]=false; r.cooldown=0; r.focus=3;
        a=new Attack(r,1,e.p); assertEquals(0,a.hits.get(0).stun);
    }
    @Test public void aVisibleSkewerTargetSurvivesTheShadowOfACorner() {
        // The two approaches to the stairs from the live Ranger run.
        for(int start:new int[]{9,10}) {
            Run r=new Run(7441133,1,false);
            r.enemies.clear();
            r.p=at(start,4);
            r.board.reveal(r.p);
            int target=at(start==9?15:13,5),shadow=at(12,5);
            assertTrue(r.board.visible[target]);
            assertTrue(r.board.open(shadow));
            assertFalse(r.board.visible[shadow]);
            Enemy bat=new Enemy(BAT,target,1),hidden=new Enemy(MAUL,shadow,1);
            r.enemies.add(bat);
            r.enemies.add(hidden);
            String before=Save.write(r);
            if(start==10)assertTrue(new Attack(r,Attack.BASIC,target).valid());
            Attack shot=new Attack(r,Attack.SKILL,target);
            assertTrue(shot.problem,shot.valid());
            assertTrue(shot.cells.contains(target));
            assertFalse(shot.cells.contains(shadow));
            assertEquals(1,shot.hits.size());
            assertEquals(8,shot.hits.get(0).damage);
            assertEquals(before,Save.write(r));
            assertTrue(r.attack(Attack.SKILL,target));
            assertEquals(0,bat.hp);
            assertEquals(hidden.max,hidden.hp);
            assertEquals(0,hidden.pin);
            assertEquals(1,r.turn);
            // Replacing that shadow with genuine cover must stop the same shot.
            r.board.tile[shadow]=COLUMN;
            r.board.reveal(r.p);
            r.cooldown=0; r.focus=3;
            r.enemies.clear();r.enemies.add(new Enemy(BAT,target,1));
            assertFalse(r.board.visible[target]);
            assertFalse(new Attack(r,Attack.SKILL,target).valid());
        }
    }
    @Test public void visibleTargetsAndReturnFireShareALineInEveryOctant() {
        int samples=0;
        int[] angles=new int[8];
        for(int seed=1;seed<=10;seed++) {
            Run r=new Run(seed,1,false);
            for(int p=0;p<SIZE;p+=11) if(r.board.open(p)) {
                r.p=p;
                r.board.reveal(p);
                for(int c=0;c<SIZE;c++) if(Attack.inRange(r,Attack.SKILL,c)) {
                    r.enemies.clear();
                    Enemy bow=new Enemy(BOW,c,1);
                    bow.aim=p;
                    r.enemies.add(bow);
                    Attack shot=new Attack(r,Attack.SKILL,c);
                    assertTrue(shot.valid());
                    assertTrue(shot.cells.contains(c));
                    for(int lit:shot.cells.toArray()) assertTrue(r.board.visible[lit]);
                    assertTrue(Monsters.area(r,bow).contains(p));
                    angles[Facing.toward(p,c,-1)]++;
                    samples++;
                }
            }
        }
        for(int count:angles) assertTrue(count>0);
        assertTrue(samples>10000);
    }
    @Test public void aTelegraphedRayContainsTheTileItAimedAt() {
        Run r=new Run(7441133,1,false);
        r.p=at(5,8);
        r.board.reveal(r.p);
        Enemy bow=new Enemy(BOW,at(3,2),1);
        bow.aim=r.p;
        assertTrue(r.board.visible[bow.p]);
        assertTrue(r.board.clear(bow.p,r.p));
        assertTrue(Monsters.area(r,bow).contains(r.p));
    }
    @Test public void skullArcherGivesOneTurnToDodge() {
        Run r=new Run(102,1,false); r.enemies.clear();
        Enemy e=new Enemy(BOW,r.p+3,1); r.enemies.add(e);
        int hp=r.hp;
        r.use("wait"); assertTrue(r.danger(r.p)); assertEquals(hp,r.hp);
        assertFalse(r.walk(r.p-1,false));
        assertTrue(r.walk(r.p-W,false)); assertEquals(hp,r.hp); assertEquals(-1,e.aim);
        r.use("wait"); r.use("wait"); assertTrue(r.danger(r.p));
        r.use("wait"); assertTrue(r.hp<hp);
    }
    @Test public void travelCannotWalkOntoKnownSpikes() {
        Run r=new Run(53,0,false); r.enemies.clear();
        int trap=r.p+3;
        assertEquals(0,r.path(trap).size);
        assertFalse(r.path(trap+1).contains(trap));
        r.walk(r.p+1,false);r.walk(r.p+1,false);
        assertFalse(r.walk(trap,false));assertEquals(2,r.turn);
        assertTrue(r.walk(trap,true));assertEquals(29,r.hp);
    }
    @Test public void restoreRejectsInvalidVersionsAndAlteredWorlds() {
        Run r=new Run(401,0,false); String s=Save.write(r);
        for (String bad:new String[]{s.substring(0,100),s.replace("\"hp\":36","\"hp\":999"),s.replace("\"version\":1","\"version\":6"),
                s.replace('#','.'),s.replace("\"talents\":0","\"talents\":1"),s.replace("\"p\":","\"garbage\":"),"{}",s+s})
            assertThrows(RuntimeException.class,()->Save.read(bad));
        assertEquals(s,Save.write(r));
    }
    @Test public void bothModesKeepTheirOwnRules() {
        Run c=new Run(123,0,true); Run e=new Run(123,0,false);
        String classic=Save.write(c);
        assertFalse(e.use("eat")); assertFalse(c.choose(0));
        e.attack(1,e.p+1); assertEquals(classic,Save.write(c));
        assertEquals(85,e.food); c.attack(1,c.p+1);assertEquals(84,c.food);
        assertEquals(8,c.limit());assertEquals(5,e.limit());
        assertTrue(Save.read(Save.write(c)).classic);
        assertFalse(Save.read(Save.write(e)).classic);
    }
}
