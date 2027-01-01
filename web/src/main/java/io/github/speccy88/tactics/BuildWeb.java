/*
 * Pixel Dungeon
 * Copyright (C) 2012-2015 Oleg Dolya
 *
 * Shattered Pixel Dungeon
 * Copyright (C) 2014-2026 Evan Debenham
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Adapted 2027-01-01 from glassesmonkey's BuildWeb by the Pixel Dungeon
 * Tactics contributors. One texture, no reflective game registry or JS patches.
 */
package io.github.speccy88.tactics;

import com.github.xpenatan.gdx.teavm.backends.shared.config.AssetFileHandle;
import com.github.xpenatan.gdx.teavm.backends.shared.config.compiler.TeaCompiler;
import com.github.xpenatan.gdx.teavm.backends.shared.config.reflection.DefaultReflectionListener;
import com.github.xpenatan.gdx.teavm.backends.web.config.backend.WebBackend;
import java.io.File;
import org.teavm.vm.TeaVMOptimizationLevel;

public final class BuildWeb {
    public static void main(String[] args) {
        WebBackend backend = new WebBackend()
            .setCopyLoadingAsset(false)
            .setHtmlTitle("Pixel Dungeon Tactics")
            .setStartJettyAfterBuild(false);
        new TeaCompiler(backend)
            .addAssets(new AssetFileHandle("src/main/atlas"))
            .setMainClass(WebLauncher.class.getName())
            .setOutputName("tactics")
            .setDebugInformationGenerated(false)
            .setSourceMapsFileGenerated(false)
            .setOptimizationLevel(TeaVMOptimizationLevel.ADVANCED)
            .setObfuscated(true)
            .setReflectionListener(new EmptyReflectionListener())
            .build(new File("build/compiler"));
    }

    private static final class EmptyReflectionListener extends DefaultReflectionListener {
        @Override protected void setupDefaultPatterns() { }
        @Override public boolean shouldEnableReflection(String name) { return false; }
    }
}
