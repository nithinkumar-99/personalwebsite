// p5 with only the parts the sketches use, which is about 60% of the whole
// library. A sketch that calls something from another part fails when it
// runs, not when it builds, so add the part here: data, dom, image, io,
// type or utilities.
import p5 from "p5/core";
import shape from "p5/shape";
import color from "p5/color";
import accessibility from "p5/accessibility";
import math from "p5/math";
import events from "p5/events";
import webgl from "p5/webgl";

shape(p5);
color(p5);
accessibility(p5);
math(p5);
events(p5);
webgl(p5);

export default p5;
