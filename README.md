# Fúria de Ferro — Run and Gun 2D

Jogo de ação lateral original (personagens, cenários, sprites e áudio próprios), feito em
HTML5 + Canvas 2D + TypeScript. Resolução interna 640x360 (16:9), 60 Hz com passo fixo.

Todo o visual é pixel art gerada por código e todo o áudio é sintetizado (WebAudio):
não há imagens, músicas nem fontes externas. O build é **um único arquivo** `dist/index.html`.

## Assets (estrutura profissional)

O jogo usa um pipeline de assets com atlas de sprites **embutidos no próprio bundle** —
ou seja, o `dist/index.html` é **um único arquivo HTML autocontido** (~660 KB) que funciona
sozinho: duplo clique, `file://`, e-mail, pendrive — sem pasta `assets/` nem internet:

| Embutido | Conteúdo |
| --- | --- |
| `ATLAS_IMAGES[0]` (132 KB, 900 frames) | heróis e Legião Carmesim, todas as poses/armas/quadros |
| `ATLAS_IMAGES[1]` (60 KB, 41 frames) | céus, paralaxe, tiles e props dos 5 temas |
| `ATLAS_IMAGES[2]` (12 KB, 20 frames) | tanque/blindado/robô/helicóptero/torre |
| `ATLAS_IMAGES[3]` (9 KB, 12 frames) | armas, granadas e consumíveis |
| `ATLAS_IMAGES[4]` (31 KB, 105 frames) | quadros de explosão |

- `src/game/assets.ts` (AssetManager) carrega os atlas embutidos no boot e os instala no núcleo gráfico;
  sprites ausentes caem na arte procedural — o jogo **nunca** quebra por asset faltando.
- `src/game/atlas-data.ts` é gerado pelo pipeline (data-URIs) — não editar à mão.
- A fonte de verdade é o código; os atlas são derivados. Para regenerar: `sh tools/gen-assets.sh`.
- `assets/README.md` antigo foi substituído por este fluxo; a pasta `public/` ficou só com
  manifest, ícone e service worker. Resultado: um único `.html` joga-se offline, sem nenhuma dependência.

## Televisores

O jogo foi feito para tela cheia e navegação por controle. O que funciona em cada cenário:

| Cenário | Como jogar em tela cheia |
| --- | --- |
| Android TV / Google TV / Fire TV | Instale o PWA pelo navegador (ou empacote com Capacitor/TWA) — abre em `display: fullscreen` |
| Samsung Tizen | Navegador da TV (pontual) ou app web em modo desenvolvedor |
| LG webOS | Navegador / app HTML em modo desenvolvedor |
| PC ou Raspberry Pi no HDMI | `chromium --kiosk dist/index.html`, ou qualquer browser em tela cheia |
| Apple TV | Embale com Capacitor (WKWebView) |
| Chromecast | Transmitir aba do Chrome com o jogo aberto |
| Roku TV | NÃO suportado: Roku não executa HTML5/JS |
| Remoto comum (setas + OK) | Funciona: OK = Enter (confirma), Back/Return = Esc (voltar) |

Recursos de TV no jogo:

- **Tela cheia**: botão TELA CHEIA no menu, e `TELA CHEIA AUTOMÁTICA` (padrão ligado) que entra
  em tela cheia no primeiro toque/botão — exigência dos navegadores e das TVs modernas.
- **MODO TV (área segura)**: reduz a área útil para 88% — compensa o overscan de TVs que cortam
  as bordas (ative se o HUD ficar rente/cortado na sua TV).
- **Navegação 100% por controle**: Gamepad API (USB/Bluetooth) já configurada; remapeável por
  completo em Configurações → Configurar Controle (A/B/X/Y, LB/LT/RB/RT, Analógicos, D-pad, Start/Select).
- Manifesto PWA com `display: fullscreen` e categoria games; funciona offline após instalado.
- Texto do jogo em 640x360 renderizado com pixel-perfect scaling — legível de 2-3 m.

## Como rodar

```
npm install
npm run build      # gera dist/index.html (+ manifest, ícone e service worker)
npm run dev        # desenvolvimento
```

| Plataforma | Como usar |
| --- | --- |
| Windows / Linux | Abra `dist/index.html` no navegador, ou empacote a pasta `dist` com Electron, Tauri ou NW.js. |
| Android | Hospede a pasta `dist` e use "Instalar app" (PWA), ou empacote com Capacitor / WebView. |
| iPhone | Hospede a pasta `dist` e use "Adicionar à Tela de Início" (PWA), ou empacote com Capacitor. |
| Game Stick Lite | Precisa de um firmware/app com navegador ou WebView (Chromium). O jogo é 100% navegável só com o controle. Não foi testado no aparelho real. |

Depois da primeira visita (ou empacotado), funciona sem internet. O progresso fica em LocalStorage.

## Controles

Opções novas em Configurações: Tamanho dos botões (Pequeno/Normal/Grande), Mão Dominante
(Direita/Esquerda — espelha todo o cluster de toque), Tremor de Câmera (Desligado/Normal/Forte).

| Ação | Teclado | Controle (padrão Xbox-like, reconfigurável) | Toque |
| --- | --- | --- | --- |
| Mover / mirar para cima / agachar | Setas ou WASD | Direcional ou analógico esquerdo (deadzone ajustável) | Direcional virtual |
| Pular (baixo+pulo desce de plataformas) | Espaço | A (0) | PULO |
| Atirar | J | B (1), e também RB(5)/RT(7) | TIRO |
| Granada / especial do veículo | K | X (2) | GRAN |
| Trocar arma | E | Y (3) | via pause (`USAR ITEM DE CURA` / tecla E) |
| Ação: entrar e sair de veículos | L | LB (4) | AÇÃO |
| Correr (ou segure a direção) | Shift | RB-like button 5 | automático |
| Usar cura rápida | Q | LT (6) | CURA |
| Inventário (usar item escolhido) | I | Select (8) | INV |
| Pausar / confirmar | Enter / Esc / P | Start (9) | II |

Mensagens de conexão/desconexão de controle aparecem na tela. Menus são navegáveis com o controle.
O mapeamento inteiro é reconfigurável em Configurações → Configurar Controle.

## Sistemas implementados

**Vida e cura**
- Regeneração automática configurável (liga/desliga, tempo de espera 1–8 s, velocidade LENTA/NORMAL/RÁPIDA),
  reinicia a cada dano recebido e vale em cobertura.
- Consumíveis: Bandagem (+1), Ração Militar (+2), Kit Médico (+4). Quantidades no HUD, cura rápida (Q/LT),
  inventário com navegação própria (tecla I ou Select). Uso bloqueado quando vazio ou com vida cheia.
- Drops de cura frequentes (~33% das baixas em humanos, mais em veículos/chefes; calibrado por tabelas
  ponderadas editáveis no topo de `world.ts`). Chefes derrubam kits.
- Inimigos humanos buscam cobertura atrás de sacos de areia quando feridos (metade do dano sob cobertura,
  e abandonam o plano se o saco de areia for destruído).

**Armas e veículos**
- Pistola, metralhadora, espingarda, lança-chamas, lança-foguetes, plasma — cada uma com munição própria
  por arma, dano e cadência próprios. Troca de arma com E/Y entre armas carregadas.
- Tanque, blindado e robô: vida própria, canhão alinhado à boca da arma, tiro especial por explosão,
  recuo, flash de cano, câmera tremedeiras, dano real a inimigos e destrutíveis.
  (Correção: projéteis de aliados ignoram sólidos por 2 quadros ao nascer — antes um cano rente à
  parede fazia o tiro sumir — e a posição de saída segue a inclinação ao mirar para cima.)

**Inimigos e chefes**
- Soldado, metralhador, fogueteiro, paraquedista, jipe, tanque, robô, helicóptero, torre.
- Reação ao impacto: soldados atordoam (stun) e se curva ao fogo.
- 5 chefes com barra de energia, padrões de ataque, fase de fúria e sequência de destruição;
  reforços varridos na chegada e drops de cura garantidos ao derrotar.

**Fases**
- Selva, base militar, cidade, deserto, fortaleza — parallax, obstáculos destrutíveis, barris
  explosivos, itens escondidos, paraquedas de suprimento em lutas de chefe.

## Estrutura (`src/game`)

| Arquivo | Função |
| --- | --- |
| `gfx.ts` | Resolução 640x360, fonte bitmap, cache de sprites |
| `art.ts` | Sprites de heróis, inimigos, veículos, consumíveis e chefes |
| `bg.ts` | Cenários e tiles dos 5 temas |
| `levels.ts` | Dados das fases |
| `world.ts` | Física, jogador, armas, veículos, drops, HUD |
| `foes.ts` | IA de inimigos e chefes |
| `audio.ts` | Efeitos sonoros e música em sequenciador |
| `input.ts` | Teclado, Gamepad API (deadzone, reconexão) e toque |
| `save.ts` | LocalStorage |
| `main.ts` | Laço principal e telas |

## Limitações conhecidas / não implementado

- Campanha para 1 jogador. O cooperativo não está implementado (a entrada é abstraída por ações, mas
  o motor assume um jogador; não foi adicionado nada pela metade).
- Red Cross/symbol-free first-aid icon used for the kit. Weapons are individual pools, not magazines/reloads.
- Todo o pixel art é procedural (nenhum sprite de terceiros foi usado): a referência visual foi o
  estilo arcade militar de linhas grossas e paletas quentes, com arte original.
- Teste automatizado headless (bot + node-canvas) cobre as 5 fases, regeneração, cura, tanque,
  drops e os menus. NÃO foi testado em Game Stick Lite, celular real, Chrome/Firefox, nem o áudio.
- Os botões fixos RB(5)/RT(7) sempre atiram e LB(4) age, além dos botões configuráveis.
