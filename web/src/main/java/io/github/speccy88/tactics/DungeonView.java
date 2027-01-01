package io.github.speccy88.tactics;

import com.badlogic.gdx.Gdx;
import com.badlogic.gdx.graphics.GL20;
import com.badlogic.gdx.graphics.Pixmap;
import com.badlogic.gdx.graphics.Texture;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.g2d.TextureRegion;
import com.badlogic.gdx.math.MathUtils;
import com.badlogic.gdx.math.Matrix4;
import com.badlogic.gdx.utils.IntArray;
import com.badlogic.gdx.utils.ScreenUtils;
import java.util.IdentityHashMap;
import static io.github.speccy88.tactics.Board.*;

/** World art lives in one immutable atlas. Camera units are integer backing-store pixels. */
final class DungeonView {
    private final Session session;
    private final SpriteBatch batch=new SpriteBatch(1800);
    private final Texture texture=new Texture(Gdx.files.internal("vault.png"));
    private final TextureRegion[] picture=new TextureRegion[76], mirrored=new TextureRegion[76];
    private final TextureRegion white, glow;
    private final Texture light;
    private final Matrix4 projection=new Matrix4();
    private final IdentityHashMap<Enemy,Integer> previous=new IdentityHashMap<>();
    private final boolean[] warnings=new boolean[SIZE];
    private int left,top,u=64,width,height,revision=-1,oldP=-1,heroP=-1,depth;
    private float phase=1,time;
    private boolean motion=true, dirty=true;
    private float idle;
    private int inspected=-1;
    private Run r, priorRun;
    private Board b;
    private Attack aim;
    private static final int GOLD=0xffcf59, MINT=0x44fff7, DANGER=0xff543d, NIGHT=0x04071b;

    DungeonView(Session session) {
        this.session=session;
        texture.setFilter(Texture.TextureFilter.Nearest,Texture.TextureFilter.Nearest);
        for (int i=0;i<picture.length;i++) {
            picture[i]=new TextureRegion(texture,(i%8)*64,(i/8)*64,64,64);
            mirrored[i]=new TextureRegion(picture[i]);
            mirrored[i].flip(true,false);
        }
        // A reusable radial light mask and a solid texel, used only for lighting and HUD indicators.
        Pixmap mask=new Pixmap(66,64,Pixmap.Format.RGBA8888);
        mask.setBlending(Pixmap.Blending.None);
        for (int i=0;i<64;i++) for(int j=0;j<64;j++) {
            float d=Math.max(0,1-(float)Math.sqrt((i-31.5)*(i-31.5)+(j-31.5)*(j-31.5))/32);
            mask.drawPixel(i,j,0xffffff00|(int)(255*d*d));
        }
        mask.drawPixel(65,0,0xffffffff);
        light=new Texture(mask); mask.dispose();
        white=new TextureRegion(light,65,0,1,1);
        glow=new TextureRegion(light,0,0,64,64);
    }
    void camera(int dx,int dy,int tile,boolean motion) {
        left=dx; top=dy; u=Math.max(8,tile); this.motion=motion;
        dirty=true;
    }
    void resize(int w,int h) {
        width=w; height=h;
        dirty=true;
        batch.setProjectionMatrix(projection.setToOrtho2D(0,0,w,h));
    }
    private void tint(int color,float alpha) {
        batch.setColor((color>>16&255)/255f,(color>>8&255)/255f,(color&255)/255f,alpha);
    }
    private void box(float x,float y,float w,float h,int rgb,float alpha) {
        tint(rgb,alpha);
        batch.draw(white,Math.round(x),height-Math.round(y+h),Math.round(x+w)-Math.round(x),Math.round(y+h)-Math.round(y));
    }
    private void frame(float x,float y,int color,float a,float thickness) {
        box(x,y,u,thickness,color,a); box(x,y+u-thickness,u,thickness,color,a);
        box(x,y+thickness,thickness,u-2*thickness,color,a); box(x+u-thickness,y+thickness,thickness,u-2*thickness,color,a);
    }
    private void brackets(float x,float y,int color) {
        int k=Math.max(2,u/20), length=u/4;
        for(int i=0;i<2;i++) for(int j=0;j<2;j++) {
            box(x+i*(u-length),y+j*(u-k),length,k,color,1);
            box(x+i*(u-k),y+j*(u-length),k,length,color,1);
        }
    }
    private void draw(int id,float x,float y,float size,float value) {
        batch.setColor(value,value,value,1f);
        batch.draw(picture[id],Math.round(x),height-Math.round(y+size),Math.round(size),Math.round(size));
    }
    private void sprite(int id,float x,float y,float size,float dy,float light) {
        draw(id,x+u*(1-size)*.5f,y+u*(1-size+dy),u*size,light);
    }
    private void figure(int id,boolean flip,float x,float y,float size,float dy) {
        // Mirror just the figure. Hit boxes, floor marks and health bars use the
        // same camera coordinates whichever way the character is looking.
        int side=Math.round(size*u);
        batch.setColor(1,1,1,1);
        batch.draw(flip?mirrored[id]:picture[id],Math.round(x+(u-side)*.5f),
            height-Math.round(y+u*(1+dy)),side,side);
    }
    private void halo(float x,float y,float w,float h,int color,float a) {
        tint(color,a);
        batch.draw(glow,x-w/2,height-y-h/2,w,h);
    }
    private int sx(int c) { return left+x(c)*u; }
    private int sy(int c) { return top+y(c)*u; }
    private static int variation(int c,int seed) {
        int t=c*1779033703+seed*24691;
        t^=t>>>14; t*=474557; return (t^(t>>>10))&255;
    }
    // Unknown cells are always drawn from the same opaque rock and mist,
    // independent of the hidden terrain. Dim edges soften the sight boundary.
    private void fog(int c) {
        boolean edge=false;
        for (int d:STEPS) {
            int n=c+d;
            if (valid(n) && distance(c,n)==1 && b.seen[n]) { edge=true;break; }
        }
        float value=edge?.36f:.53f;
        int v=variation(c,r.seed);
        batch.setColor(.74f*value,.84f*value,value,1);
        TextureRegion rock=picture[edge?14:15];
        batch.draw(texture,sx(c),height-sy(c)-u,u,u,rock.getRegionX(),rock.getRegionY(),64,64,(v&1)!=0,(v&2)!=0);
    }
    private void ground(int c) {
        int x=sx(c), y=sy(c);
        char t=b.tile[c];
        int v=variation(c,r.seed+r.depth);
        int tile;
        boolean wall=solid(t) && t!=COLUMN;
        if(wall) {
            if(t==FALL || t==TORCH || t==FLAG) tile=11;
            else if (!b.open(c+W) && !b.open(c-W) && !b.open(c+1) && !b.open(c-1)) tile=14;
            else tile=v%9<3?10:v%5==0?9:8;
        } else if(t==POOL) tile=(v%3==1?13:12);
        else if(t==RUNE || t==WELL || t==SPENT || t==DRY) tile=7;
        else if(r.depth==r.limit() && Math.abs(x(c)-14)<=1) tile=v%3==0?7:0;
        else tile=v%10<4 ? 0:1+v%6;
        float value=b.visible[c]?1f-.025f*Math.max(0,distance(c,r.p)-2):.43f;
        float cool=1f, red=1f, green=1f;
        if (r.depth==2 || r.depth==6) {red=.73f; cool=.85f;green=1.12f;}
        else if (r.depth==3 || r.depth==7) {red=1.46f; green=.84f;cool=.69f;}
        else if (r.depth==4) {red=1.28f; green=.83f;}
        else if (r.depth==r.limit()) {red=.88f; green=1.1f;}
        if (tile==12 || tile==13) {
            value*=.92f+.08f*MathUtils.sin(time*2+c);
            red=cool=green=1;
        }
        batch.setColor(Math.min(1,value*red),Math.min(1,value*green),Math.min(1,value*cool),1f);
        batch.draw(picture[tile],x,height-y-u,u,u);
        if(!wall && !b.open(c-W)) {
            box(x,y,u,u*.17f,NIGHT,.26f);
            box(x,y,u,u*.06f,NIGHT,.35f);
        }
        if(!wall && !b.open(c-1)) box(x,y,u*.09f,u,NIGHT,.22f);
        if (!b.visible[c]) box(x,y,u,u,NIGHT,.26f);
    }
    private void prop(int c) {
        int x=sx(c),y=sy(c);
        float value=b.visible[c]?1f:.45f;
        switch (b.tile[c]) {
            case COLUMN:
                halo(x+u*.5f,y+u*.82f,u*1.7f,u*.85f,NIGHT,1);
                int id=r.depth==2 || r.depth==6?41:r.depth==4 || r.depth==r.limit()?43:36;
                sprite(id,x,y,id==36?1.19f:1.12f,-.02f,value); break;
            case ROCK:
                if (b.open(c+W) && variation(c,r.seed+31)%6==0) sprite(38,x,y,.71f,-.19f,value);
                break;
            case TORCH:
                sprite(37,x,y,.94f+.027f*MathUtils.sin(time*9+c),.07f,value); break;
            case FALL: sprite(40,x,y,1.17f,.18f,value);break;
            case FLAG: sprite(39,x,y,.96f,.06f,value);break;
            case CHEST: sprite(32,x,y,.88f,-.03f,value);break;
            case OPEN: sprite(33,x,y,.78f,-.07f,value*.78f);break;
            case SPIKES: sprite(34,x,y,.93f,-.02f,value);break;
            case STAIRS:
                sprite(35,x,y,.99f,0,value);
                if(!r.unlocked()) sprite(46,x,y,.45f,-.15f,value);
                break;
            case RUNE: sprite(47,x,y,1f,-.04f,value);break;
            case SPENT: sprite(47,x,y,.79f,-.07f,value*.5f);break;
            case WELL: sprite(42,x,y,.92f,-.05f,value);break;
            case DRY: sprite(42,x,y,.8f,-.03f,value*.45f);break;
            default:break;
        }
    }
    private void lighting(int c) {
        if(!b.visible[c]) return;
        int x=sx(c)+u/2,y=sy(c)+u/2;
        switch(b.tile[c]) {
            case TORCH:
                halo(x,y,4.6f*u,4.6f*u,0xff8928,.55f+.09f*MathUtils.sin(time*7+c));
                halo(x,y+u*.63f,1.36f*u,2.6f*u,0xff981f,.3f);
                break;
            case POOL:
                if(variation(c,r.seed)%3==1) halo(x,y,2.34f*u,2.34f*u,0x00efff,.19f);
                if(motion) {
                    float flicker=MathUtils.sin(time*2.5f+c*126);
                    if(flicker>.7f) draw(55,x+u*.17f,y-.22f*u,.16f*u,(flicker-.7f)*3.33f);
                }
                break;
            case FALL: case RUNE: case WELL: halo(x,y,2.8f*u,2.8f*u,0x16eeff,.32f); break;
            case STAIRS: if(r.unlocked()) halo(x,y,3*u,3*u,GOLD,.38f);break;
            default:break;
        }
    }
    private void marks(int c) {
        int x=sx(c),y=sy(c);
        if (aim!=null && Attack.inRange(r,aim.mode,c)) {
            box(x,y,u,u,MINT,.12f);
            frame(x,y,MINT,.43f,Math.max(1,u/50));
        }
        if (warnings[c]) {
            box(x,y,u,u,0xff361f,.38f+.07f*MathUtils.sin(time*6));
            frame(x,y,DANGER,.97f,Math.max(2,u/21));
        }
        if (aim!=null && (aim.cells.contains(c) || aim.trail.contains(c))) {
            box(x,y,u,u,GOLD,.38f);
            frame(x,y,GOLD,.96f,Math.max(2,u/22));
        }
        if(session.route.contains(c)) box(x+u*.44f,y+u*.44f,.12f*u,.12f*u,MINT,.83f);
    }
    private void actor(Enemy e) {
        int c=e.p;
        if (!b.visible[c]) return;
        float x=sx(c),y=sy(c);
        float idle=MathUtils.sin(time*(e.type==Enemy.BAT?6:2.7f)+c);
        if(previous.containsKey(e) && b.visible[previous.get(e)]) {
            int from=previous.get(e);
            float t=Math.min(1,phase*2);
            x=MathUtils.lerp(sx(from),x,t);
            y=MathUtils.lerp(sy(from),y,t);
        }
        halo(x+u*.5f,y+u*.78f,u*1.65f,u*.84f,NIGHT,1);
        float size=e.type==Enemy.GEL?.91f:e.type==Enemy.KING?1.46f:1.05f;
        float dy=e.type==Enemy.BAT?-.18f+.083f*idle:-.1f+.02f*idle;
        boolean warning=r.playing() && e.aim>=0;
        int focus=warning?e.aim:r.p;
        figure(e.type==Enemy.KING && warning?31:20+e.type,x(focus)>x(c),x,y,size,dy);
        float w=e.type==Enemy.KING?1.2f*u:.66f*u, h=Math.max(3,u*.066f);
        float xl=x+(u-w)/2f,yt=y+u*.88f;
        box(xl-h*.5f,yt-h*.5f,w+h,h*2,NIGHT,1);
        box(xl,yt,w,h,0x632535,1);
        box(xl,yt,w*e.hp/e.max,h,0xff514e,1);
        if(warning) {
            float ex=x+u*.78f,ey=y-.24f*u;
            box(ex-.04f*u,ey-.045f*u,u*.21f,.47f*u,NIGHT,.94f);
            box(ex,ey,u*.12f,u*.22f,GOLD,1);
            box(ex,ey+u*.28f,u*.12f,u*.1f,GOLD,1);
        }
        if(e.burn>0) draw(53,x,y+.42f*u,.4f*u,1);
        if(e.pin>0) draw(55,x+.65f*u,y+.50f*u,.34f*u,1);
    }
    private int heroFrame(int direction,boolean strikes,boolean walking) {
        int base=64+4*r.hero;
        switch(direction) {
            case Facing.N: return base+3;
            case Facing.NW: case Facing.NE: return base+2;
            case Facing.S: return base;
            default:
                if(strikes) return r.hero==0?19:28+r.hero;
                if(walking && r.hero==0) return 28;
                return direction==Facing.E || direction==Facing.W ? base+1:16+r.hero;
        }
    }
    private void hero() {
        float t=Math.min(1,phase*2);
        float x=MathUtils.lerp(sx(oldP),sx(r.p),t), y=MathUtils.lerp(sy(oldP),sy(r.p),t);
        boolean strikes=r.lastStrike>=0 && phase<.73f;
        if (strikes) {
            float lunge=MathUtils.sin(phase*MathUtils.PI/.73f)*u*.19f;
            x+=Integer.signum(x(r.lastStrike)-x(r.p))*lunge;
            y+=Integer.signum(y(r.lastStrike)-y(r.p))*lunge;
        }
        halo(x+u*.5f,y+u*.82f,u*1.85f,u*.8f,NIGHT,1);
        int direction=r.facing;
        if(aim!=null && aim.valid()) direction=Facing.toward(r.p,aim.target,direction);
        boolean walking=oldP!=r.p && t<1;
        float lift=walking?.06f*MathUtils.sin(t*MathUtils.PI):0;
        figure(heroFrame(direction,strikes,walking),direction>Facing.S,x,y,
            1.13f,-.05f+.018f*MathUtils.sin(3*time)-lift);
        brackets(sx(r.p),sy(r.p),warnings[r.p]?DANGER:MINT);
        if (r.guard>0) draw(61,x-u*.09f,y+u*.56f,.43f*u,1);
        if(phase<1 && r.lastPlan!=null) {
            Attack plan=r.lastPlan;
            float s=Math.min(1,phase*2.3f);
            int tx=sx(r.lastStrike),ty=sy(r.lastStrike);
            if (distance(r.lastStrike,r.p)>1 && s<1)
                draw(r.hero==1 && plan.mode!=Attack.POT?55:53,MathUtils.lerp(x,tx,s)+u*.25f,
                    MathUtils.lerp(y,ty,s)+u*.25f,.5f*u,1);
            for(int c:plan.cells.toArray()) {
                float m=.16f+.84f*MathUtils.sin(MathUtils.PI*phase);
                if (m>.2f) sprite(plan.mode==Attack.POT || r.hero==2?53:62,sx(c),sy(c),m,-(1-m)/2,1);
            }
        }
        if(phase<1 && r.damageTaken>0) box(0,0,width,height,DANGER,.14f*(1-phase));
    }
    private final IdentityHashMap<Enemy,Integer> current=new IdentityHashMap<>();
    private void updateTurn() {
        revision=session.revision;
        boolean changed=r!=priorRun || depth!=r.depth;
        phase=changed || !motion ? 1:0;
        previous.clear();
        if(!changed) previous.putAll(current);
        current.clear();
        oldP=changed?r.p:heroP;
        heroP=r.p; depth=r.depth; priorRun=r;
        java.util.Arrays.fill(warnings,false);
        for(Enemy e:r.enemies) {
            current.put(e,e.p);
            if(e.aim>=0) for(int c:Monsters.area(r,e).toArray()) warnings[c]=b.visible[c];
        }
    }
    void render() {
        if (!session.active || width==0 || height==0) return;
        r=session.run; b=r.board;
        dirty |= revision!=session.revision || aim!=session.preview || inspected!=session.inspect || phase<1f;
        aim=session.preview;
        inspected=session.inspect;
        if(revision!=session.revision) updateTurn();
        float dt=Math.min(.06f,Gdx.graphics.getDeltaTime());
        time=motion ? time+dt : 0;
        phase=motion ? Math.min(1,phase+dt*3.9f) : 1;
        // Keep input, animation and camera frames immediate. Save battery between
        // turns by only refreshing idle torchlight at approximately 20 Hz.
        idle+=dt;
        if(!dirty && (!motion || idle<.048f)) return;
        dirty=false;
        idle=0;
        ScreenUtils.clear(.015f,.021f,.077f,1);
        int minX=Math.max(0,-left/u-1), maxX=Math.min(W,(width-left)/u+2);
        int minY=Math.max(0,-top/u-1), maxY=Math.min(H,(height-top)/u+2);
        batch.begin();
        for (int pass=0;pass<4;pass++) {
            if(pass==2) batch.setBlendFunction(GL20.GL_SRC_ALPHA, GL20.GL_ONE);
            if(pass==3) batch.setBlendFunction(GL20.GL_SRC_ALPHA, GL20.GL_ONE_MINUS_SRC_ALPHA);
            for(int y=minY;y<maxY;y++) for(int x=minX;x<maxX;x++) {
                int c=x+W*y;
                if(!b.seen[c]) {
                    if(pass==0) fog(c);
                    continue;
                }
                switch(pass) {
                    case 0:ground(c);break;
                    case 1:prop(c);break;
                    case 2:lighting(c);break;
                    default:marks(c);break;
                }
            }
        }
        for(Enemy e:r.enemies) actor(e);
        hero();
        if (aim!=null) {
            if(valid(aim.target) && b.visible[aim.target]) brackets(sx(aim.target),sy(aim.target),GOLD);
            if(aim.landing>=0) {
                int x=sx(aim.landing), y=sy(aim.landing);
                brackets(x,y,MINT);
                draw(55,x+.24f*u,y+.24f*u,.52f*u,1);
            }
        }
        if(session.inspect>=0) brackets(sx(session.inspect),sy(session.inspect),GOLD);
        batch.end();
    }
    void dispose() { batch.dispose(); texture.dispose(); light.dispose(); }
}
