import * as T from '../../vendor/three/three.module.js';

import {spatialRoomLighting} from './spatial-room-lighting.js';

const rooms = [
  {label: 'Apartment', title: '公寓', floor: 0, height: 4, halfWidth: 5, halfDepth: 4, switchX: 3.68},
  {label: 'Ballroom', title: '宴会厅', floor: -8, height: 5.2, halfWidth: 12, halfDepth: 6, switchX: 10.05},
  {label: 'Suite', title: '套房', floor: 8, height: 4, halfWidth: 8, halfDepth: 4, switchX: 2.1}
];
const installed = new WeakMap();
const cube = new T.BoxGeometry();
const porcelain = new T.MeshStandardMaterial({color: 0xe3d7bf, roughness: .31});
const bronze = new T.MeshStandardMaterial({color: 0x8a7554, metalness: .62, roughness: .34});
const recess = new T.MeshStandardMaterial({color: 0x403b33, roughness: .68});

function piece(parent, material, x, y, z, w, h, d, geometry = cube) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

function makeSwitch(root, room) {
  const plate = new T.Group();
  plate.name = room.label + ' light switch';
  plate.position.set(room.switchX, room.floor + 1.25, room.halfDepth - .081);
  plate.rotation.y = Math.PI;
  root.add(plate);
  piece(plate, bronze, 0, 0, .009, .166, .245, .018);
  piece(plate, porcelain, 0, 0, .022, .154, .231, .015);
  piece(plate, recess, 0, 0, .032, .102, .147, .011);
  const rocker = piece(plate, porcelain, 0, 0, .046, .093, .133, .026);
  const screw = new T.CylinderGeometry(1, 1, 1, 12);
  for (const y of [-.094, .094]) {
    const head = piece(plate, bronze, 0, y, .032, .008, .004, .008, screw);
    head.rotation.x = Math.PI / 2;
    piece(plate, recess, 0, y, .035, .010, .002, .002);
  }
  // Keep the proximity target on the room side of the entrance.
  plate.userData.interactionPoint = plate.localToWorld(new T.Vector3(0, 0, .85));
  return {plate, rocker};
}

function makePull(root, joinery, panel, floor, side) {
  const pull = new T.Group();
  pull.name = joinery.name.replace('window joinery', side + ' curtain pull');
  // Independent of the decorative surround so the building's click ray can hit it.
  const anchor = root.worldToLocal(panel.getWorldPosition(new T.Vector3()));
  pull.position.set(anchor.x, floor + 1.28, anchor.z + .103);
  root.add(pull);
  panel.geometry.computeBoundingBox();
  const length = anchor.y + panel.geometry.boundingBox.max.y - pull.position.y;
  const cord = new T.CylinderGeometry(1, 1, 1, 10);
  piece(pull, bronze, 0, length / 2, 0, .009, length, .009, cord);
  const grip = new T.LatheGeometry([[.014,-.09],[.036,-.082],[.042,-.055],
    [.027,.015],[.025,.064],[.016,.085]].map(([x,y]) => new T.Vector2(x,y)), 16);
  piece(pull, bronze, 0, 0, 0, 1, 1, 1, grip);
  piece(pull, porcelain, 0, -.045, 0, .042, .017, .042, cord);
  return pull;
}

function captureLights(objects) {
  return objects.map(light => ({light, intensity: light.intensity}));
}

function setLights(lights, fraction) {
  for (const {light, intensity} of lights) light.intensity = intensity * fraction;
}

// Install after refineWindows and lightRooms. update() receives the player's
// building-space position and the frame delta in seconds.
export function installRoomControls({root, register, status}) {
  if (installed.has(root)) return installed.get(root);
  const scene = root.parent;
  const lighting = spatialRoomLighting(root, rooms);
  const controls = rooms.map(room => {
    const bank = root.getObjectByName(room.label + ' window joinery');
    const panels = bank.children.filter(o => o.userData.setDraw);
    const {plate, rocker} = makeSwitch(root, room);
    const fixtures = [root.getObjectByName('Room ceiling light ' + room.floor)];
    const opal = new Set();
    if (room.label === 'Ballroom') {
      fixtures.push(...scene.children.filter(o => o.isPointLight && o.position.y < 0));
      root.traverse(o => {if (o.name === 'Opal globe') opal.add(o.material)});
    }
    const lamps = captureLights(fixtures);
    const glow = Array.from(opal, material => [material, material.emissiveIntensity]);
    const control = {room, lightsOn: true, closed: false, draw: 0, panels};
    rocker.rotation.x = -.15;
    register(plate, () => (control.lightsOn ? '关闭' : '打开') + room.title + '灯', () => {
      control.lightsOn = !control.lightsOn;
      rocker.rotation.x = control.lightsOn ? -.15 : .15;
      setLights(lamps, Number(control.lightsOn));
      for (const [material, intensity] of glow)
        material.emissiveIntensity = control.lightsOn ? intensity : 0;
      status(room.title + (control.lightsOn ? '已开灯' : '已关灯'));
    }, 1.15);
    for (const panel of panels) {
      const pull = makePull(root, bank, panel, room.floor, panel.position.x < 0 ? 'left' : 'right');
      register(pull, () => (control.closed ? '拉开' : '合上') + room.title + '窗帘', () => {
        control.closed = !control.closed;
        status('正在' + (control.closed ? '合上' : '拉开') + room.title + '窗帘');
      }, 2.1);
    }
    return control;
  });

  function update(_position, dt) {
    for (let i = 0; i < controls.length; i++) {
      const control = controls[i];
      const remaining = Number(control.closed) - control.draw;
      if (remaining) {
        control.draw += Math.sign(remaining) * Math.min(Math.abs(remaining), dt / 1.25);
        const eased = T.MathUtils.smoothstep(control.draw, 0, 1);
        for (const panel of control.panels) panel.userData.setDraw(eased);
      }
      // With the ceiling circuit off, the open window supplies residual daylight.
      lighting.gains[i] = control.lightsOn
        ? T.MathUtils.lerp(1, .48, control.draw)
        : T.MathUtils.lerp(.055, .014, control.draw);
    }
    lighting.update();
  }
  const api = {update};
  installed.set(root, api);
  return api;
}
