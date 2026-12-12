import * as T from '../../vendor/three/three.module.js';

// Evaluate the light volume after skinning, morph targets and instancing.
// A single triangle or shared material can span both sides of a doorway.
const roomVertex = `
#include <project_vertex>
vec4 roomVertexPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  roomVertexPosition = batchingMatrix * roomVertexPosition;
#endif
#ifdef USE_INSTANCING
  roomVertexPosition = instanceMatrix * roomVertexPosition;
#endif
vRoomPosition = (worldToBuilding * modelMatrix * roomVertexPosition).xyz;
`;

export function spatialRoomLighting(root, rooms) {
  const count = rooms.length;
  const inverse = {value: new T.Matrix4()};
  const volumes = {value: rooms.map(room => new T.Vector4(
    room.halfWidth, room.halfDepth, room.floor - .18, room.floor + room.height + .12
  ))};
  const gains = {value: new Float32Array(count).fill(1)};
  const patched = new WeakSet();

  function patch(material) {
    if (patched.has(material)) return;
    patched.add(material);
    const entry=material.userData.entrySurface;
    const previousCompile = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey;
    const originalKey = previousKey.call(material);
    material.customProgramCacheKey = function () {
      const key = previousKey === T.Material.prototype.customProgramCacheKey
        ? originalKey : previousKey.call(this);
      return key + '|spatial-room-lighting-' + count + (entry || '');
    };
    material.onBeforeCompile = function (shader, renderer) {
      previousCompile.call(this, shader, renderer);
      // These chunks cover all chapter surface materials, including unlit
      // screens and blended glass. Leave depth and distance passes alone.
      if (!shader.vertexShader.includes('#include <project_vertex>') ||
          !shader.fragmentShader.includes('#include <opaque_fragment>')) return;
      Object.assign(shader.uniforms, {worldToBuilding: inverse, roomVolumes: volumes, roomGains: gains});
      shader.vertexShader = 'uniform mat4 worldToBuilding; varying vec3 vRoomPosition;\n' +
        (entry?'attribute float entrySide; varying float vEntrySide;\n':'') +
        shader.vertexShader.replace('#include <project_vertex>', roomVertex+(entry?'vEntrySide = entrySide;':''));
      shader.fragmentShader = `
        varying vec3 vRoomPosition;
        ${entry?'varying float vEntrySide;':''}
        uniform vec4 roomVolumes[${count}];
        uniform float roomGains[${count}];
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        for (int i = 0; i < ${count}; i++) {
          vec4 room = roomVolumes[i];
          vec2 inset = room.xy - abs(vRoomPosition.xz);
          float edge = min(min(inset.x, inset.y),
                           min(vRoomPosition.y - room.z, room.w - vRoomPosition.y));
          float interior = smoothstep(-0.025, 0.065, edge);
          ${entry ? `// Closed outer paint receives corridor light; frosted glass also
          // transmits the change behind it. A leaf swung into the room loses
          // this corridor contribution progressively along its span.
          float doorway = smoothstep(room.y-.58,room.y-.20,vRoomPosition.z);
          interior *= 1.0 - doorway*vEntrySide*${entry==='glass'?'0.38':'0.84'};` : ''}
          outgoingLight *= mix(1.0, roomGains[i], interior);
        }
        #include <opaque_fragment>
      `);
    };
    material.needsUpdate = true;
  }

  function coverSurface(object) {
    if (!object.isMesh && !object.isLine && !object.isPoints) return;
    if (Array.isArray(object.material)) object.material.forEach(patch);
    else patch(object.material);
  }

  // Discover additions, clones and material replacements on their next frame,
  // including actors, held props and effects parented outside the building.
  function update() {
    root.updateWorldMatrix(true, false);
    inverse.value.copy(root.matrixWorld).invert();
    root.parent.traverseVisible(coverSurface);
  }
  return {gains: gains.value, update};
}
