import { Component, type ReactNode } from 'react'

//kalau WebGL gagal, kanvas dibuang tapi teks HTML di sekitarnya tetap tampil
export default class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error: unknown) {
        console.error('[scene] kanvas 3D gagal dimuat', error)
    }

    render() {
        return this.state.failed ? null : this.props.children
    }
}
