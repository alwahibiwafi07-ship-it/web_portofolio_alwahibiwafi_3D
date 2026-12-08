import profile from '../../data/profile.json'
import TowerWorld from './TowerWorld'

const facade = profile.worlds.worldAwak.facade.map((f) => f.src)

//dunia Awak Punyo (senja hangat, bukit): Menara Stack dari world-awak.glb, atau dunia sintetis kalau model belum ada
export default function WorldAwak() {
    return <TowerWorld id="worldAwak" url={`${import.meta.env.BASE_URL}models/world-awak.glb`} terrain="hills" facade={facade} />
}

