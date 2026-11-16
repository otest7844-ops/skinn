/**
 * CameraRig.js — one fixed broadcast camera with a slightly tighter framing.
 */
import * as THREE from 'three';
import { CFG } from '../config.js';

const _desired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();
const _proj = new THREE.Vector3();

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'broadcast';
    this._pos = new THREE.Vector3(0, CFG.CAM.HEIGHT, CFG.CAM.DIST);
    this._look = new THREE.Vector3();
    this._zoom = 1;
    camera.position.copy(this._pos);
    camera.lookAt(this._look);
  }

  update(dt, focus, spread = 0.5, nearGoal = false) {
    const C = CFG.CAM;
    const k = 1 - Math.exp(-C.LERP * dt);
    const targetZoom = nearGoal
      ? C.ZOOM_MIN
      : C.ZOOM_MIN + (C.ZOOM_MAX - C.ZOOM_MIN) * Math.min(1, Math.max(0, spread));
    this._zoom += (targetZoom - this._zoom) * k;
    _desired.set(
      focus.x * 0.85,
      C.HEIGHT * this._zoom,
      focus.z * 0.45 + C.DIST * this._zoom
    );
    _lookDesired.set(focus.x, 0, focus.z * 0.8);
    this._pos.lerp(_desired, k);
    this._look.lerp(_lookDesired, k);
    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._look);
  }

  toScreen(pos, out) {
    _proj.copy(pos).project(this.camera);
    out.x = (_proj.x + 1) / 2 * innerWidth;
    out.y = (1 - _proj.y) / 2 * innerHeight;
    return out;
  }
}

export default CameraRig;
