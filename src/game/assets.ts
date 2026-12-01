// AssetManager: os atlas de sprites vêm EMBUTIDOS no próprio bundle (data-URIs) —
// o jogo roda 100% autocontido a partir de um único arquivo HTML, sem depender de
// nenhum arquivo externo. Falha no carregamento nunca trava o jogo: a arte procedural assume.
import { setAtlas, atlasReady, type AtlasMap } from './gfx';
import { ATLAS_IMAGES } from './atlas-data';
import mapJson from './atlas-map.json';

const MAP = mapJson as unknown as AtlasMap;

export const Assets = {
  ready: false,
  failed: false,
  loading: null as Promise<boolean> | null,
  /** inicia o carregamento em segundo plano (idempotente) */
  load() {
    if (this.loading) return this.loading;
    this.loading = setAtlas(ATLAS_IMAGES, MAP).then((ok) => {
      this.ready = ok && atlasReady();
      this.failed = !ok;
      return this.ready;
    });
    return this.loading;
  },
};
