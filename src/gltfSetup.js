// All our .glb files are Draco-compressed (smaller downloads), so the GLTF loader needs the Draco decoder.
// It is served from /public/draco/ (copied from three/examples/jsm/libs/draco/gltf/) instead of
// Google's CDN, so the 3D cars don't depend on a third-party server being reachable.
// Import this module before anything calls useGLTF / useGLTF.preload.
import { useGLTF } from '@react-three/drei'

useGLTF.setDecoderPath('/draco/')
