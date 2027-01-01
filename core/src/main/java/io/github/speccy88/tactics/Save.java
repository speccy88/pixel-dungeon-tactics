package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.JsonReader;
import com.badlogic.gdx.utils.JsonValue;
import static io.github.speccy88.tactics.Board.*;
import static io.github.speccy88.tactics.Json.*;

/** All authoritative state is committed together. Never mutate a running game on a failed import. */
public final class Save {
    private Save() {}
    public static final int VERSION=1;
    public static String write(Run r) { return text(tree(r)); }
    public static JsonValue tree(Run r) {
        JsonValue j=obj();
        put(j,"version",VERSION); put(j,"classic",r.classic); put(j,"seed",r.seed); put(j,"hero",r.hero);
        put(j,"depth",r.depth); put(j,"turn",r.turn); put(j,"p",r.p); put(j,"state",r.state);
        // Keep the first release's southeast pose implicit. Its exact canonical
        // bytes and checksum remain valid for both slots and exported saves.
        if(r.facing!=Facing.SE) put(j,"facing",r.facing);
        put(j,"hp",r.hp); put(j,"max",r.max); put(j,"focus",r.focus); put(j,"cooldown",r.cooldown);
        put(j,"guard",r.guard); put(j,"talents",r.talents); put(j,"weapon",r.weapon);
        put(j,"potions",r.potions); put(j,"bombs",r.bombs); put(j,"food",r.food); put(j,"rations",r.rations);
        put(j,"treasures",r.treasures); put(j,"skills",r.skills); put(j,"kills",r.kills); put(j,"runes",r.runes);
        put(j,"tiles",new String(r.board.tile)); put(j,"seen",mask(r.board.seen));
        JsonValue enemies=arr();
        for (Enemy e:r.enemies) {
            JsonValue m=obj();
            put(m,"type",e.type); put(m,"p",e.p); put(m,"hp",e.hp); put(m,"max",e.max);
            put(m,"damage",e.damage); put(m,"aim",e.aim); put(m,"alert",e.alert);
            put(m,"pin",e.pin); put(m,"burn",e.burn); put(m,"stun",e.stun);
            put(m,"pattern",e.pattern); put(m,"recovery",e.recovery); put(m,"stage",e.stage);
            enemies.addChild(m);
        }
        j.addChild("enemies",enemies);
        return j;
    }
    private static void require(boolean ok) {
        if (!ok) throw new IllegalArgumentException("Invalid game data");
    }
    private static int number(JsonValue j,String key,int min,int max) {
        JsonValue n=j.require(key);
        require(n.isLong() && n.asLong()>=min && n.asLong()<=max);
        return n.asInt();
    }
    public static Run read(String data) {
        // Only our compact, ASCII, bounded-depth representation is accepted.
        require(data!=null && data.length()>=SIZE*2 && data.length()<=24576);
        int level=0;
        for(int i=0;i<data.length();i++) {
            char c=data.charAt(i);
            require(c>31 && c<127 && c!='\\' && c!='/');
            if(c=='{' || c=='[') require(++level<=3);
            if(c=='}' || c==']') require(--level>=0);
        }
        require(level==0);
        JsonValue j=new JsonReader().parse(data);
        require(j.isObject() && j.getInt("version")==VERSION && j.require("classic").isBoolean());
        Run r=new Run(number(j,"seed",1,999999999),number(j,"hero",0,2),j.getBoolean("classic"));
        r.depth=number(j,"depth",1,r.limit());
        if (r.depth!=1) new FloorBuilder(r).create();
        Board b=r.board;
        r.state=number(j,"state",Run.PLAY,Run.DEFEAT);
        r.turn=number(j,"turn",0,9999999);
        r.p=number(j,"p",0,SIZE-1);
        if(j.has("facing")) r.facing=number(j,"facing",Facing.N,Facing.NW);
        r.talents=number(j,"talents",0,4095);
        for(int i=0;i<4;i++) require(Integer.bitCount((r.talents>>(i*3))&7)==(!r.classic && i<r.depth-1?1:0));
        r.max=Builds.health(r.hero)+(r.has(Builds.SHELL)?8:0);
        r.hp=number(j,"hp",0,r.max);
        require((r.hp==0)==(r.state==Run.DEFEAT));
        r.guard=number(j,"guard",0,Run.GUARD_CAP); r.cooldown=number(j,"cooldown",0,r.has(Builds.QUICK)?2:3);
        r.focus=number(j,"focus",0,3); r.potions=number(j,"potions",0,100); r.bombs=number(j,"bombs",0,100);
        r.food=number(j,"food",0,100); r.rations=number(j,"rations",0,100);
        r.kills=number(j,"kills",0,300); r.treasures=number(j,"treasures",0,100); r.skills=number(j,"skills",0,r.turn);
        r.weapon=r.savedDepthRank();
        require(r.classic || (r.food==85 && r.rations==0));
        String tiles=j.getString("tiles"), seen=j.getString("seen");
        require(tiles.length()==SIZE && seen.length()==SIZE);
        r.runes=0;
        for (int i=0;i<SIZE;i++) {
            char was=b.tile[i], now=tiles.charAt(i);
            require(now==was || (was==CHEST && now==OPEN) || (was==SPIKES && now==FLOOR) ||
                (was==RUNE && now==SPENT) || (was==WELL && now==DRY));
            if (now==SPENT) r.runes++;
            b.tile[i]=now;
            b.seen[i]=seen.charAt(i)=='1';
        }
        require(b.open(r.p) && b.seen[r.p]);
        require(r.state!=Run.CHOICE || !r.classic && b.tile[r.p]==STAIRS && r.unlocked());
        require(r.state!=Run.VICTORY || r.depth==r.limit());
        b.reveal(r.p);
        r.enemies.clear();
        JsonValue monsters=j.require("enemies");
        require(monsters.isArray() && monsters.size<=32);
        boolean king=false;
        for(JsonValue m=monsters.child;m!=null;m=m.next) {
            Enemy e=new Enemy(number(m,"type",0,Enemy.KING),number(m,"p",0,SIZE-1),r.depth);
            require(b.open(e.p) && r.enemy(e.p)==null && r.p!=e.p);
            if(e.type==Enemy.KING) { require(!king && r.depth==r.limit()); king=true; }
            e.hp=number(m,"hp",1,e.max); e.aim=number(m,"aim",-1,SIZE-1);
            require(e.aim==-1 || b.open(e.aim) && distance(e.aim,e.p)<=SIGHT);
            e.alert=number(m,"alert",0,3); e.pin=number(m,"pin",0,2);
            e.burn=number(m,"burn",0,3); e.stun=number(m,"stun",0,1);
            e.pattern=number(m,"pattern",0,2); e.recovery=number(m,"recovery",0,1);
            e.stage=number(m,"stage",0,2);
            r.enemies.add(e);
        }
        require(king==(r.depth==r.limit() && r.state!=Run.VICTORY));
        require(write(r).equals(data));
        r.log="Run restored.";
        r.stop=true;
        return r;
    }
}
