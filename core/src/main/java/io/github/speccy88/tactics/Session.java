package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import com.badlogic.gdx.utils.JsonValue;
import static io.github.speccy88.tactics.Json.*;
import static io.github.speccy88.tactics.Board.*;

/** Narrow command protocol shared by native tests and the released JavaScript. */
public final class Session {
    Run run;
    Attack preview;
    int inspect=-1, revision;
    IntArray route=new IntArray();
    boolean active;

    public String dispatch(String op,int a,int b,String data) {
        if ("validate".equals(op)) {
            try { return Save.write(Save.read(data)); }
            catch (RuntimeException bad) { return ""; }
        }
        if ("catalog".equals(op)) {
            JsonValue catalog=obj();
            catalog.addChild("heroes",strings(Builds.HERO)); catalog.addChild("skills",strings(Builds.SKILL));
            catalog.addChild("talents",strings(Builds.NAME)); catalog.addChild("effects",strings(Builds.DESC));
            catalog.addChild("monsters",strings(Enemy.NAME)); catalog.addChild("tips",strings(Enemy.TIP));
            put(catalog,"width",W); put(catalog,"height",H);
            return text(catalog);
        }
        if ("new".equals(op) || "load".equals(op)) {
            run="new".equals(op)?new Run(a,b,"classic".equals(data)):Save.read(data);
            revision++; active=true; reset();
            return "ok";
        }
        if ("home".equals(op)) { active=false; reset(); return "ok"; }
        if (run==null) return "";
        Run r=run;
        switch(op) {
            case "save": return Save.write(r);
            case "view": return view();
            case "inspect": inspect=valid(a) && r.board.seen[a]?a:-1; return "";
            case "preview":
                reset();
                preview=new Attack(r,a,b);
                return plan(preview);
            case "range":
                IntArray cells=new IntArray();
                for(int c=0;c<SIZE;c++) if(Attack.inRange(r,a,c)) cells.add(c);
                return text(list(cells));
            case "path":
                route=r.path(a); return text(list(route));
            case "cancel": reset(); return "";
            default: break;
        }
        boolean changed;
        switch (op) {
            case "walk": changed=r.walk(a,b==1); break;
            case "attack": changed=r.attack(Attack.BASIC,a); break;
            case "commit":
                if (preview==null || !preview.valid() || preview.mode!=a || preview.target!=b) return "";
                changed=r.attack(a,b); break;
            case "descend": changed=r.descend(); break;
            case "choose": changed=r.choose(a); break;
            default: changed=r.use(op); break;
        }
        if (changed) { reset(); revision++; }
        return changed?"ok":"";
    }

    private void reset() { preview=null; inspect=-1; route.clear(); }
    private String view() {
        JsonValue v=obj();
        put(v,"visible",mask(run.board.visible));
        put(v,"log",run.log); put(v,"stop",run.stop); put(v,"wounded",run.damageTaken);
        put(v,"limit",run.limit()); put(v,"reach",Attack.reach(run,0));
        put(v,"warning",run.warningDamage(run.p));
        JsonValue warnings=arr();
        for (Enemy e:run.enemies) if (e.aim>=0) {
            IntArray area=Monsters.area(run,e);
            for(int c:area.toArray()) if (run.board.visible[c]) warnings.addChild(new JsonValue((long)c));
        }
        v.addChild("warnings",warnings);
        if(run.lastPlan!=null) v.addChild("previous",attackInfo(run.lastPlan));
        return text(v);
    }
    private static JsonValue attackInfo(Attack attack) {
        JsonValue p=obj();
        put(p,"valid",attack.valid()); put(p,"problem",attack.problem);
        put(p,"mode",attack.mode); put(p,"target",attack.target);
        put(p,"range",attack.range); put(p,"cost",attack.cost); put(p,"cooldown",attack.cooldown);
        put(p,"landing",attack.landing); put(p,"guard",attack.guard);
        p.addChild("cells",list(attack.cells)); p.addChild("trail",list(attack.trail));
        JsonValue hits=arr();
        for(Attack.Hit h:attack.hits) {
            JsonValue m=obj();
            put(m,"pos",h.origin); put(m,"damage",h.damage); put(m,"pin",h.pin);
            put(m,"burn",h.burn); put(m,"stun",h.stun); put(m,"trap",h.trap);
            hits.addChild(m);
        }
        p.addChild("hits",hits);
        return p;
    }
    private static String plan(Attack a) { return text(attackInfo(a)); }
}
