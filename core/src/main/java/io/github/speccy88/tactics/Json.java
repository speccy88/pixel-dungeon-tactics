package io.github.speccy88.tactics;

import com.badlogic.gdx.utils.IntArray;
import com.badlogic.gdx.utils.JsonValue;
import com.badlogic.gdx.utils.JsonWriter;

/** Explicit trees avoid reflective field lookups across the JVM / TeaVM boundary. */
public final class Json {
    private Json() {}
    public static JsonValue obj() { return new JsonValue(JsonValue.ValueType.object); }
    public static JsonValue arr() { return new JsonValue(JsonValue.ValueType.array); }
    public static void put(JsonValue j,String k,int n) { j.addChild(k,new JsonValue((long)n)); }
    public static void put(JsonValue j,String k,boolean b) { j.addChild(k,new JsonValue(b)); }
    public static void put(JsonValue j,String k,String s) { j.addChild(k,new JsonValue(s)); }
    public static JsonValue list(IntArray a) {
        JsonValue v=arr();
        for (int i=0;i<a.size;i++) v.addChild(new JsonValue((long)a.get(i)));
        return v;
    }
    public static JsonValue strings(String[] values) {
        JsonValue v=arr();
        for (String s:values) v.addChild(new JsonValue(s));
        return v;
    }
    public static String mask(boolean[] bits) {
        StringBuilder s=new StringBuilder(bits.length);
        for(boolean b:bits) s.append(b?'1':'0');
        return s.toString();
    }
    public static String text(JsonValue value) { return value.toJson(JsonWriter.OutputType.json); }
}
