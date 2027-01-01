/*
 * Adapted from glassesmonkey's WebLauncher and FastPreloadApplicationListener.
 * GPL-3.0-or-later. 2027-01-01: different game, isolated storage, a single
 * preload, no external audio, browser controls with a shared camera transform.
 */
package io.github.speccy88.tactics;

import com.badlogic.gdx.ApplicationAdapter;
import com.badlogic.gdx.Files;
import com.badlogic.gdx.Gdx;
import com.github.xpenatan.gdx.teavm.backends.web.WebApplication;
import com.github.xpenatan.gdx.teavm.backends.web.WebApplicationConfiguration;
import com.github.xpenatan.gdx.teavm.backends.web.WebGraphicsAccess;
import com.github.xpenatan.gdx.teavm.backends.web.assetloader.*;
import org.teavm.jso.JSBody;
import org.teavm.jso.JSFunctor;
import org.teavm.jso.JSObject;

public final class WebLauncher extends ApplicationAdapter {
    private final Session session=new Session();
    private DungeonView view;
    private static final String ID="io.github.speccy88.tactics";
    public static void main(String[] args) {
        WebApplicationConfiguration config=new WebApplicationConfiguration("canvas");
        // DOM ResizeObserver owns the exact board rect, including safe areas and DPR.
        config.width=config.height=-1;
        config.storagePrefix=ID; config.localStoragePrefix=ID+".assets";
        config.showDownloadLogs=false;
        config.baseUrlProvider=WebLauncher::root;
        new WebApplication(new WebLauncher(),new Preload(),config) {
            @Override protected void initAudio() { /* The UI owns optional procedural feedback. */ }
            @Override protected void onError(Throwable error) {
                super.onError(error);
                failure("Unable to draw the dungeon. Reload to resume.");
            }
        };
    }

    private static final class Preload extends ApplicationAdapter {
        @Override public void create() {
            AssetInstance.getLoaderInstance().loadAsset("vault.png", AssetType.Binary, Files.FileType.Internal,
                new AssetLoaderListener<WebBlob>() {
                    @Override public void onSuccess(String url,WebBlob data) { WebApplication.get().setPreloadReady(); }
                    @Override public void onFailure(String url) { failure("Dungeon art could not be loaded."); }
                });
        }
    }
    @Override public void create() {
        WebGraphicsAccess.skipWarmupFrames(Gdx.graphics);
        view=new DungeonView(session);
        ready(session::dispatch,view::camera);
    }
    @Override public void resize(int width,int height) { view.resize(width,height); }
    @Override public void render() { view.render(); }
    @Override public void dispose() { if (view!=null) view.dispose(); }

    @JSFunctor private interface Dispatch extends JSObject { String call(String op,int a,int b,String data); }
    @JSFunctor private interface Camera extends JSObject { void set(int dx,int dy,int tile,boolean motion); }
    @JSBody(script="return new URL('./', document.baseURI).href;")
    private static native String root();
    @JSBody(params={"dispatch","camera"},script="window.tacticsReady(dispatch,camera);")
    private static native void ready(Dispatch dispatch,Camera camera);
    @JSBody(params="message",script="window.tacticsFailure(message);")
    private static native void failure(String message);
}
