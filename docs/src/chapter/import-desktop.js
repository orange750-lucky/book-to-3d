import * as T from '../../vendor/three/three.module.js';

export function installDesktop(root, computer, openGame) {
  const desk = new T.Box3().setFromObject(root.getObjectByName('Desk top'));
  const old = new T.Box3().setFromObject(root.getObjectByName('Laptop base'));
  const center = old.getCenter(new T.Vector3());
  const remove = [];
  root.traverse(o => { if (/^(Laptop |Keyboard |Mouse |Keycap )/.test(o.name)) remove.push(o); });
  remove.forEach(o => o.removeFromParent());
  computer.name = 'Laptop screen'; // Stable action identifier used by chapter scripts.
  const original = new T.Box3().setFromObject(computer);
  const size = original.getSize(new T.Vector3());
  computer.scale.setScalar(Math.min(1.55 / size.x, (desk.max.z-desk.min.z-.08)/size.z));
  const scaled = new T.Box3().setFromObject(computer);
  const mid = scaled.getCenter(new T.Vector3());
  computer.position.set(center.x-mid.x,desk.max.y-scaled.min.y,center.z-mid.z);
  computer.position.z = T.MathUtils.clamp(computer.position.z,desk.min.z-scaled.min.z+.02,desk.max.z-scaled.max.z-.02);
  root.add(computer);
  computer.updateWorldMatrix(true,true);
  const monitor = new T.Box3().setFromObject(computer.getObjectByName('Computer_Low'));
  const screenSize = monitor.getSize(new T.Vector3());
  const panel = new T.Mesh(new T.PlaneGeometry(screenSize.x*.94,screenSize.y*.88),new T.MeshBasicMaterial({color:0x101419}));
  panel.name='Desktop active display';
  monitor.getCenter(panel.position);panel.position.z=monitor.max.z+.002;
  root.add(panel);computer.attach(panel);
  return {object:computer, activate(texture){panel.material.map=texture;panel.material.color.set(0xffffff);panel.material.needsUpdate=true;openGame();}};
}
