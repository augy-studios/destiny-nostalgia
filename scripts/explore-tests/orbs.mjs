// The orbs: words over an orb go by the clock, and a fade asks for pictures.
import assert from "node:assert/strict";
import * as THREE from "../../main-site/vendor/three/three.site.r187b.min.js";
import { createOrbs } from "../../main-site/js/explore/orbs.js";

// Just enough of an HTML element for the names and bubbles.
function fakeElement() {
  const element = {
    style: { setProperty() {} }, children: [], hidden: false, textContent: "", className: "", offsetWidth: 40, offsetHeight: 12, clientWidth: 800, clientHeight: 450,
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    remove() {},
    append(...others) {
      element.children.push(...others);
    },
    prepend(...others) {
      element.children.unshift(...others);
    },
    getBoundingClientRect() {
      return { width: 800, height: 450, left: 0, top: 0 };
    },
  };
  return element;
}

export function testOrbWordsAndFades() {
  const realDocument = globalThis.document;
  const realObserver = globalThis.ResizeObserver;
  const realNow = performance.now;
  let clock = 1000;
  globalThis.document = { createElement: fakeElement };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  performance.now = () => { return clock; };
  try {
    const layer = fakeElement();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 100);
    const orbs = createOrbs(THREE, { scene, layer, quality: "low", hasGlowPass: false, isMotionReduced: true });
    orbs.setPeople([{ id: "a", name: "Ana", colour: 1, isParty: false, isHere: true }]);
    orbs.place("a", { x: 0, y: 0, z: -4, share: 1, speed: 0, isInWater: false });
    assert.equal(orbs.update(0.1, camera), true, "somebody who fades in needs more pictures");
    for (let step = 0; step < 40; step += 1) {
      orbs.update(0.1, camera);
    }
    assert.equal(orbs.update(0.1, camera), false, "then it is calm again");
    const label = layer.children.find((child) => { return child.className.includes("explore-name"); });
    const [bubble] = label.children;
    orbs.say("a", "Hi there!");
    assert.equal(bubble.hidden, false);
    // With reduced motion hardly any picture is drawn in all that time.
    clock += 7000;
    orbs.update(0.1, camera);
    assert.equal(bubble.hidden, true, "the words go by the clock");
    orbs.say("a", "Hi again!");
    orbs.say("a", "");
    assert.equal(bubble.hidden, true, "no words, no bubble");
    orbs.dispose();
    assert.equal(scene.children.length, 0);
  } finally {
    globalThis.document = realDocument;
    globalThis.ResizeObserver = realObserver;
    performance.now = realNow;
  }
}
