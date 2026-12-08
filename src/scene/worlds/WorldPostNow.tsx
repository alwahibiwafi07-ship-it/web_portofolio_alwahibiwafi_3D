import PlaceholderWorld from './PlaceholderWorld'

//dunia Post Now (malam ungu, blok kota), placeholder CP2 (diganti model asli di CP4), dimuat lazy sebagai chunk sendiri
export default function WorldPostNow() {
    return <PlaceholderWorld id="worldPostNow" terrain="city" />
}
