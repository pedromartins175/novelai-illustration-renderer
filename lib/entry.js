// three.js + the glTF loader + the VRM plug-in, as one file for the NovelAI Living Map 3D userscript.
// three.js (MIT, © three.js authors) · @pixiv/three-vrm (MIT, © pixiv Inc.)
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
const out = Object.assign({}, T, { GLTFLoader, VRMLoaderPlugin, VRMUtils });
try { globalThis.NAI_THREE = out; } catch (e) { /* a sandbox without globalThis */ }
export default out;
