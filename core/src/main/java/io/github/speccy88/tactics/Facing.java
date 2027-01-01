package io.github.speccy88.tactics;

import static io.github.speccy88.tactics.Board.*;

/** Clockwise octants in map space. These codes are part of the save format. */
public final class Facing {
    private Facing() {}
    public static final int N=0, NE=1, E=2, SE=3, S=4, SW=5, W=6, NW=7;

    public static int toward(int from,int to,int previous) {
        int dx=x(to)-x(from), dy=y(to)-y(from);
        if (dx==0 && dy==0) return previous;
        // 2/5 separates the 22.5 degree octants for every in-range grid vector.
        if (Math.abs(dy)*5<=Math.abs(dx)*2) return dx>0?E:W;
        if (Math.abs(dx)*5<=Math.abs(dy)*2) return dy>0?S:N;
        return dy>0 ? (dx>0?SE:SW) : (dx>0?NE:NW);
    }
}
