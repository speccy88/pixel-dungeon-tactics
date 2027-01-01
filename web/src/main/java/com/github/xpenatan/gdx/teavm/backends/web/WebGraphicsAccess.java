/*
 * From glassesmonkey/shattered-pixel-dungeon-web a827a53, GPL-3.0-or-later.
 * 2027-01-01: limit the warm-up bypass to our own loaded application.
 */
package com.github.xpenatan.gdx.teavm.backends.web;

import com.badlogic.gdx.Graphics;

public final class WebGraphicsAccess {
    private WebGraphicsAccess() { }

    /** gdx-teavm 1.5.6 normally suppresses render calls during the first 60 frames. */
    public static void skipWarmupFrames(Graphics graphics) {
        WebGraphics g = (WebGraphics)graphics;
        g.frameId = Math.max(g.frameId, 60L);
    }
}
