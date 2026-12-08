import profile from '../../data/profile.json'
import TowerWorld from './TowerWorld'

const facade = profile.worlds.worldRoutinely.facade.map((f) => f.src)

//dunia Routinely (padang): Menara Stack dari world-routinely.glb, atau dunia sintetis kalau model belum ada
export default function WorldRoutinely() {
    return <TowerWorld id="worldRoutinely" url={`${import.meta.env.BASE_URL}models/world-routinely.glb`} terrain="meadow" facade={facade} />
}

