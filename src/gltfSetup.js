// All our .glb files are Draco-compressed (smaller downloads), so the GLTF loader needs the Draco decoder.
// It is served from /public/draco/ (copied from three/examples/jsm/libs/draco/gltf/) instead of
// Google's CDN, so the 3D cars don't depend on a third-party server being reachable.
// Import this module before anything calls useGLTF / useGLTF.preload.
import { useGLTF } from '@react-three/drei'

useGLTF.setDecoderPath('/draco/')

// Loads a .glb like useGLTF (same loader class, so the same cache), but also reports the download's
// progress in bytes through onProgress(ProgressEvent). useGLTF's own progress only counts whole files,
// so one big model would show 0% until it had fully arrived.
import { useLoader } from '@react-three/fiber'
import { GLTFLoader, DRACOLoader } from 'three-stdlib'

let draco = null
function withDraco(loader) {
  if (!draco) {
    draco = new DRACOLoader()
    draco.setDecoderPath('/draco/')
  }
  loader.setDRACOLoader(draco)
}

export function useGLTFWithProgress(url, onProgress) {
  return useLoader(GLTFLoader, url, withDraco, onProgress)
}
