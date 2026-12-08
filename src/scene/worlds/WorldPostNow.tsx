import profile from '../../data/profile.json'
import TowerWorld from './TowerWorld'

const facade = profile.worlds.worldPostNow.facade.map((f) => f.src)

//dunia Post Now (malam ungu, kota): Menara Stack dari world-postnow.glb, atau dunia sintetis kalau model belum ada
export default function WorldPostNow() {
    return <TowerWorld id="worldPostNow" url={`${import.meta.env.BASE_URL}models/world-postnow.glb`} terrain="city" facade={facade} />
}

