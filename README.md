<div align="center">

<img src="assets/icon-512.png" alt="RPGzada Mobile" width="120">

# RPGzada Mobile

**Jogue Foundry VTT pelo celular, com o mapa, a ficha e o chat na palma da mão.**

[![Foundry v13](https://img.shields.io/badge/Foundry-v13-ff6400?style=flat-square)](https://foundryvtt.com)
[![Foundry v14 beta](https://img.shields.io/badge/Foundry%20v14-beta-8a63d2?style=flat-square)](#-foundry-v14-beta)
[![D&D 5e](https://img.shields.io/badge/Sistema-D%26D%205e-c0392b?style=flat-square)](https://github.com/foundryvtt/dnd5e)
[![Fabula Ultima](https://img.shields.io/badge/Sistema-Fabula%20Ultima-2e86c1?style=flat-square)](#-sistemas)
[![Versão](https://img.shields.io/github/v/release/WanderlanLima/rpgzada-mobile?style=flat-square&label=vers%C3%A3o&color=e0a33c)](https://github.com/WanderlanLima/rpgzada-mobile/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/WanderlanLima/rpgzada-mobile/total?style=flat-square&color=4cae63)](https://github.com/WanderlanLima/rpgzada-mobile/releases)

[Sistemas](#-sistemas) •
[Instalação](#-instalação) •
[Primeiros passos](#-primeiros-passos-no-celular) •
[Funcionalidades](#-funcionalidades) •
[Configurações](#%EF%B8%8F-configurações) •
[Dúvidas](#-dúvidas-e-problemas)

</div>

---

## ✨ O que é

O Foundry VTT foi feito para computador: no celular, os botões ficam minúsculos, o mapa não aceita pinça e não existe clique direito. O **RPGzada Mobile** resolve isso. É só instalar no servidor: **os jogadores não instalam nada**. Eles abrem o link do jogo no navegador do celular e a interface se adapta sozinha.

|  | O que você ganha |
|:---:|---|
| 🗺️ | **Mapa por toque:** arrastar, pinça para zoom, tocar para andar, segurar para ping |
| 🧙 | **Ficha de D&D 5e** feita para o polegar, com rolagem em um toque |
| 💬 | **Chat e combate** do Foundry em tela cheia, com aviso quando é a sua vez |
| ✋ | **Clique direito e arrastar e soltar** funcionando no toque |
| 🔄 | **Tela cheia e paisagem**, com o layout pensado para o celular deitado |
| 🚪 | **Tela de entrada própria**, com login por toque e acesso de administrador |
| 📲 | **Instala como app**, em tela cheia e com ícone próprio |
| ☀️ | **Tela sempre ligada** e **reconexão automática** quando a internet oscila |
| 🖼️ | **Imagens em tela cheia** com pinça para dar zoom |
| ❤️ | **Painel rápido do token**: PV, PM e condições sem abrir a ficha |
| 🔓 | **Acesso a tudo do Foundry:** diário, compêndios, macros, configurações |

---

## 🎲 Sistemas

| Sistema | Suporte |
|---|---|
| **D&D 5e** | Completo, com a **ficha de celular** própria do módulo |
| **Fabula Ultima** | Suportado. A aba **Ficha** abre a ficha do próprio sistema em tela cheia; PV, PM e condições ficam no **painel rápido do token** |
| Outros sistemas | Tudo funciona, menos a ficha de celular: a aba **Ficha** abre a ficha do sistema |

---

## 📥 Instalação

Escolha **um** dos dois jeitos. Depois, ative o módulo no mundo (passo final).

### Opção 1: pelo Foundry (recomendado)

1. Entre na **área de administração** do Foundry (a tela de configuração, onde ficam os mundos).
2. Abra a aba **Módulos Adicionais** e clique em **Instalar Módulo**.
3. No campo **URL do Manifesto**, lá embaixo, cole:

   ```
   https://github.com/WanderlanLima/rpgzada-mobile/releases/latest/download/module.json
   ```

4. Clique em **Instalar**.

Com essa opção, o Foundry avisa quando sair versão nova: é só clicar em **Atualizar** na aba Módulos Adicionais.

> [!NOTE]
> Se o seu Foundry estiver em inglês, os nomes são **Add-on Modules**, **Install Module**, **Manifest URL** e **Install**.

### Opção 2: baixando o arquivo

1. Baixe o **[module.zip](https://github.com/WanderlanLima/rpgzada-mobile/releases/latest/download/module.zip)**.
2. Dentro da pasta `Data/modules` do Foundry, crie uma pasta chamada **`rpgzada-mobile`**.
3. Extraia o conteúdo do zip **dentro** dessa pasta. O arquivo `module.json` precisa ficar direto nela:

   ```
   Data/modules/rpgzada-mobile/module.json
   ```

4. Reinicie o Foundry.

> [!TIP]
> **Onde fica a pasta `Data`?** Na área de administração do Foundry, veja em **Configuração → Caminho dos Dados do Usuário** (*Configuration → User Data Path*). Os locais comuns são:
> - **Windows:** `%localappdata%\FoundryVTT\Data`
> - **macOS:** `~/Library/Application Support/FoundryVTT/Data`
> - **Linux:** `~/.local/share/FoundryVTT/Data`

### Passo final: ativar no mundo

Abra o mundo, vá em **⚙️ Configurações do Jogo → Gerenciar Módulos** (*Game Settings → Manage Modules*), marque **RPGzada Mobile** e salve. Pronto! 🎉

> [!NOTE]
> Funciona no **Foundry v13**. O suporte ao **v14** está em [beta](#-foundry-v14-beta).

---

## 📱 Primeiros passos no celular

**1. Abra a tela de entrada do celular.** Em vez do login normal do Foundry, use este endereço, trocando `SEU-SERVIDOR` pelo endereço do seu Foundry (o mesmo que você usa para entrar no jogo):

```
https://SEU-SERVIDOR/modules/rpgzada-mobile/login.html
```

Toque no seu nome, digite a senha e toque em **Entrar na mesa**.

**2. Instale como app** (recomendado). Faça isso com a tela de entrada aberta:

| 🤖 Android (Chrome) | 🍎 iPhone / iPad (Safari) |
|---|---|
| Menu <kbd>⋮</kbd> → **Instalar app** | **Compartilhar** <kbd>⬆</kbd> → **Adicionar à Tela de Início** |

O app abre direto na tela de entrada, **em tela cheia e com o celular deitado**, e continua assim dentro do jogo.

**3. Escolha a qualidade gráfica.** Dentro do jogo, em **Mais → Qualidade gráfica**, escolha entre imagem mais bonita e celular mais leve.

> [!TIP]
> Também dá para entrar pelo link normal (`/join`). A interface de celular liga do mesmo jeito dentro do jogo.

---

## 🧭 Funcionalidades

O jogo tem uma barra fixa com cinco abas. Com o celular **deitado** ela fica na **lateral esquerda**; em pé, fica **embaixo**.

<div align="center">

| 🗺️ Mapa | 🪪 Ficha | 💬 Chat | ⚔️ Combate | ☰ Mais |
|:---:|:---:|:---:|:---:|:---:|

</div>

### 🔄 Tela cheia e paisagem

Ao abrir o jogo no navegador, aparece o cartão **Jogar em tela cheia**. Um toque esconde as barras do navegador e **trava o celular deitado** (Android). Se você sair da tela cheia (gesto de voltar), o cartão aparece de novo.

- **iPhone:** o Safari não permite tela cheia nem travar a rotação em páginas. O módulo pede para **girar o celular**, e o jeito de jogar em tela cheia é **instalar como app**.
- **App instalado:** já abre em tela cheia e deitado, sem o cartão.
- Dá para desligar em **Configurações → Forçar tela cheia e paisagem**.

### 🗺️ Mapa

#### Gestos

| Gesto | Onde | O que acontece |
|---|---|---|
| 👆 **Arrastar** um dedo | No chão | Move o mapa |
| 🤏 **Pinça** com dois dedos | Em qualquer lugar | Zoom (e move ao mesmo tempo) |
| 👆 **Arrastar** | No seu token | Move o token com a régua, respeitando as paredes |
| 👆 **Tocar** | No seu token | Seleciona o token |
| 👆👆 **Tocar duas vezes** | No seu token | Abre a ficha |
| 👆 **Tocar** | No chão, com seu token selecionado | Mostra o caminho e a distância. **Toque de novo** no mesmo lugar (ou em **Mover**) para andar |
| ✋ **Segurar** | No seu token | Abre o **painel rápido** do token |
| ✋ **Segurar** | Num inimigo | Marca ou desmarca como alvo 🎯 |
| ✋ **Segurar** | No chão | Faz um ping para o grupo |
| 👆 **Tocar** | Numa porta | Abre ou fecha a porta |

> [!NOTE]
> Se você começar a arrastar um token e colocar o segundo dedo na tela, o movimento é cancelado e o token volta para onde estava.

#### Botões flutuantes

Ficam no canto direito do mapa:

| Botão | Função |
|:---:|---|
| 📏 | **Medir distância:** toque no ponto de partida e depois no destino |
| 🎯 | **Modo alvo:** cada toque num token marca ou desmarca; tocar no chão limpa os alvos |
| 🔲 | **Selecionar vários:** cada toque num token entra ou sai da seleção, e a barra embaixo permite **colocar os selecionados no combate** |
| 👣 | **Tocar para mover:** liga ou desliga o "tocar no chão para andar" (vem ligado para jogadores e desligado para o mestre) |
| 🛠️ | **Ferramentas da cena:** mostra os controles completos do Foundry (paredes, luzes, templates, desenhos) |
| ⌖ | **Centralizar:** leva a câmera até o seu token. Tocar de novo em 🗺️ **Mapa** na barra faz o mesmo |

#### Selecionar vários tokens e começar um combate

1. No mapa, toque no botão 🔲 **Selecionar vários**.
2. Toque em cada token que vai para o combate. Tocar de novo tira da seleção, e o botão <kbd>✔✔</kbd> seleciona todos os seus.
3. Na barra embaixo, toque em **Combate** para colocar os selecionados no combate.
4. **Mestre:** toque em **Iniciar** para começar o combate.

Também dá para colocar um token só: segure o token e toque em **Combate** no painel rápido.

#### Colocar um token no mapa

1. Abra **Mais → Atores**.
2. **Segure** o ator e escolha **Colocar no mapa**.
3. Toque no mapa onde o token deve aparecer.

Também dá para **segurar e arrastar** o ator até o mapa: a lista some enquanto você arrasta, para o mapa ficar livre.

> [!NOTE]
> Jogadores só conseguem colocar tokens se o mestre liberar a permissão **Criar novos tokens** em **Configurações → Permissões**.

#### Painel rápido do token

Segure o dedo num token seu (ou em qualquer token, se você for o mestre) para abrir o painel:

- As **duas barras do token** (PV, PM… o que o sistema mostrar nas barras) com botões <kbd>−5</kbd> <kbd>−1</kbd> <kbd>+1</kbd> <kbd>+5</kbd>, ou toque no número para digitar o valor exato.
- **Condições**: toque para ligar ou desligar.
- Atalhos para a **ficha**, o **HUD completo** do Foundry e **marcar como alvo**.

Funciona em qualquer sistema, inclusive Fabula Ultima e Tormenta20.

### 🪪 Ficha

> [!NOTE]
> Em **outros sistemas** (Fabula Ultima, Tormenta20…), a aba **Ficha** abre a ficha do próprio sistema em tela cheia, com todas as rolagens dele. A ficha de celular abaixo é exclusiva do **D&D 5e**.

#### D&D 5e

Com o celular deitado, a ficha se divide em duas colunas: o **resumo** fica à esquerda e o **conteúdo da aba** à direita.

No topo da ficha ficam os **PV** (com barra de vida), a **CA**, a **iniciativa** e o **deslocamento**.

- Toque nos **PV** para abrir o teclado numérico e aplicar **Dano**, **Cura** ou **PV temporário**. O dano tira primeiro dos temporários.
- Toque na **iniciativa** para rolar e entrar no combate.
- Se você tem mais de um personagem, troque pelo seletor abaixo do nome.

| Aba | O que tem |
|---|---|
| **Geral** | Inspiração, proficiência, dados de vida, exaustão, condições (toque para ligar/desligar), descanso curto e longo. Com 0 PV, aparecem os **testes contra a morte** |
| **Testes** | Os seis atributos com **Teste** e **Resistência**, e todas as perícias com o valor passivo. Um toque rola |
| **Ações** | Armas equipadas, habilidades, consumíveis e equipamentos usáveis. Um toque usa ou ataca |
| **Magias** | Espaços de magia em bolinhas (toque para gastar ou recuperar), magia de pacto, truques e magias por nível |
| **Itens** | Moedas e o inventário completo, separado por tipo |

> [!TIP]
> O botão <kbd>↗</kbd> no canto abre a **ficha completa** do sistema, para tudo o que não está na versão de celular. O <kbd>⋮</kbd> ao lado de cada item mostra os detalhes dele.

### 💬 Chat

É o chat do próprio Foundry em tela cheia: rolagens, cartões de ataque e botões de dano funcionam igual ao computador. Quando você está em outra aba, um **contador vermelho** mostra quantas mensagens novas chegaram.

- O campo de mensagem ocupa **uma linha só** e cresce quando você toca nele, sobrando mais espaço para as mensagens.
- Os **botões de dados** não abrem o teclado: toque em quantos dados quiser e depois em **Rolar**. O teclado só aparece quando você toca no campo de mensagem.

### 🎲 Resultado das rolagens

Toda rolagem aparece num **cartão no topo da tela**, com quem rolou, o que foi rolado e o **resultado**, mesmo com uma ficha aberta por cima do mapa. Toque no cartão para abrir o chat. Com o **Dice So Nice**, o cartão aparece quando os dados param.

### ⚔️ Combate

É o rastreador de combate do Foundry, com botões maiores. Quando chega **a sua vez**:

- o celular **vibra** e a aba Combate ganha um ponto vermelho;
- aparece o painel **Sua vez!** com a rodada e o botão **Encerrar turno**, em qualquer tela do jogo.

### 🔔 Avisos

- **Mensagem privada:** o celular vibra e mostra quem mandou e o começo da mensagem. Toque para abrir o chat.
- **Ping no mapa:** vibra quando alguém marca o mapa. Se foi o mestre, aparece um aviso: toque para a câmera ir até o lugar.

### 🖼️ Imagens em tela cheia

Quando o mestre mostra uma imagem para todos, ou você toca numa imagem de um diário ou do chat, ela abre em **tela cheia**:

- **pinça** para dar zoom e **arrastar** para mover;
- **dois toques** para aproximar ou voltar;
- <kbd>✕</kbd> para fechar.

### ☀️ Tela ligada e reconexão

- **Tela sempre ligada:** a tela do celular não apaga enquanto o jogo está aberto.
- **Reconexão:** se a internet oscilar, aparece **Reconectando…** e o jogo volta sozinho. Se a conexão não voltar em uns 45 segundos, ou se o celular ficou bloqueado por muito tempo, a página recarrega sozinha. Você não precisa fazer login de novo.

### ☰ Mais

| Seção | Opções |
|---|---|
| **Foundry** | Todas as abas da barra lateral: Atores, Itens, Diário, Tabelas, Cartas, Macros, Músicas, Compêndios, Configurações (e Cenas, para o mestre) |
| **Mapa** | Ferramentas da cena, barra de macros e pausar/retomar o jogo (mestre) |
| **Escala dos menus** | Botões <kbd>−</kbd> e <kbd>+</kbd> para aumentar ou diminuir todos os menus, e **Padrão** para voltar |
| **Celular** | Qualidade gráfica, tela cheia, instalar como app, rolagem rápida, vibração, tela sempre ligada, confirmar movimento, avisos, diagnóstico e voltar à interface de computador |
| | **Sair** do jogo |

### 🚪 Tela de entrada

A tela de login normal do Foundry não foi feita para celular, e o Foundry não deixa módulos mudarem essa página. Por isso o módulo traz a **própria tela de entrada**, que conversa com o servidor do mesmo jeito que a original:

- **Jogadores** aparecem em cartões, com um ponto verde em quem já está online. Toque no seu, digite a senha e entre. O celular lembra quem entrou da última vez.
- **Deitado**, o nome do mundo fica à esquerda e o login à direita.
- **Nenhum mundo aberto?** A tela avisa e mostra o botão **Tentar de novo** e o atalho para a configuração do servidor.
- **Administração do servidor:** com a senha de administrador, você **fecha o mundo e volta à configuração**, ou abre a **configuração do servidor** em modo celular.

### 🛠️ Configuração do servidor em modo celular

A página `setup.html` do módulo mostra a configuração do Foundry (mundos, sistemas e módulos) **sem o aviso de 1024 × 768**, em tela cheia e deitada. **Segurar** abre os menus de clique direito, por exemplo para editar ou atualizar um mundo.

### 🎨 Qualidade gráfica

Em **Mais → Qualidade gráfica** você escolhe o equilíbrio entre imagem e desempenho. Vale só para o seu aparelho e o jogo recarrega ao aplicar.

| Nível | Para quem |
|---|---|
| 💎 **Máxima** | Todos os efeitos e a melhor imagem. Celulares potentes |
| 🖼️ **Alta** | Imagem nítida com quase todos os efeitos. Bom equilíbrio |
| ⚖️ **Média** | Menos efeitos de luz e sombra. Esquenta menos |
| 🔋 **Baixa** | O mais leve possível. Celulares simples ou bateria fraca |

Depois de escolher o nível, ainda dá para ajustar:

- **Fluidez:** 30, 45 ou 60 quadros por segundo.
- **Nitidez:** mapa na resolução total da tela, mais nítido e mais pesado, ou em resolução reduzida.

### 🔍 Escala dos menus

O módulo **adapta o tamanho dos menus à tela sozinho**: num celular comum, o chat, a barra lateral e as janelas do Foundry ficam em 85%. Por cima disso, em **Mais → Escala dos menus**, você aumenta ou diminui **todos os menus** de 60% a 150%. Os menus do módulo e os do Foundry mudam juntos. O ajuste automático continua funcionando ao girar o celular ou trocar de aparelho, e **Padrão** volta ao normal.

### 🎁 Novidades

Depois de cada atualização, uma janela mostra **uma única vez** o que mudou, no celular e no computador. Para ver de novo, use **Mais → Novidades**.

### ✋ Toque em toda a interface

No Foundry de computador, muita coisa depende do clique direito e de arrastar com o mouse. No celular:

| Gesto | Equivale a | Exemplos |
|---|---|---|
| ✋ **Segurar** | Clique direito | Menu de um ator, de uma mensagem do chat, de um combatente |
| ✋➡️ **Segurar e arrastar** | Arrastar e soltar | Item para a ficha, ator para o mapa, macro para a barra |
| 👆 **Deslizar rápido** | Rolar a lista | Continua funcionando normalmente |

---

## ⚙️ Configurações

Em **⚙️ Game Settings → Configure Settings → RPGzada Mobile**. As configurações valem **só para o aparelho** em que foram feitas.

| Opção | Padrão | Para que serve |
|---|---|---|
| **Interface de celular** | Automático | *Automático* liga em celulares e tablets pequenos sem mouse. *Sempre ligada* serve para testar no computador. *Desligada* volta ao Foundry normal |
| **Forçar tela cheia e paisagem** | Ligado | Mostra o cartão de tela cheia e trava o celular deitado |
| **Gestos de toque no mapa** | Ligado | Pinça, arrastar e segurar no mapa. Também funciona em tablets e notebooks com tela de toque |
| **Escala dos menus** | 1 (sem ajuste) | Ajuste manual somado à adaptação automática à tela. Também muda em **Mais → Escala dos menus** |
| **Manter a tela ligada** | Ligado | A tela não apaga durante o jogo |
| **Confirmar o movimento ao tocar no mapa** | Ligado | Desligado, o token anda no primeiro toque |
| **Avisos de ping e mensagem privada** | Ligado | Vibração e aviso ao receber ping ou mensagem privada |
| **Rolagem rápida** | Desligado | Rola na hora, sem a janela de vantagem/desvantagem |
| **Vibrar ao tocar** | Ligado | Resposta tátil nos botões (só no Android; o iPhone não permite) |

---

## 🎲 Dicas para o mestre

- O mestre também pode jogar pelo celular ou tablet. Para editar a cena, abra 🛠️ **Ferramentas da cena**: com uma camada como *Paredes* ou *Iluminação* ativa, **um dedo desenha** e **dois dedos movem o mapa**.
- O **tocar para mover** vem desligado para o mestre, para você não mover tokens sem querer. Ligue no botão 👣 se quiser.
- Em **Mais → Pausar jogo**, você pausa a mesa inteira.
- Se o mapa travar no celular de alguém, peça para usar **Mais → Qualidade gráfica** e escolher **Média** ou **Baixa**.

---

## 🧪 Foundry v14 (beta)

O módulo instala e roda no Foundry v14, mas o suporte ainda está em **beta**: ele foi adaptado pelas notas de versão do v14 e ainda não foi testado numa mesa de verdade.

- O que muda no v14 já é tratado: o novo campo do chat e o novo formato das condições.
- Se algo falhar, só aquele recurso para; o resto do módulo continua funcionando.
- Encontrou um problema? Abra **Mais → Diagnóstico → Abrir issue no GitHub**. O relatório mostra a versão do Foundry e os erros.

---

## ❓ Dúvidas e problemas

<details>
<summary><b>A interface de celular não apareceu</b></summary>

A partir da versão 0.2.0, todo celular é reconhecido, inclusive os Galaxy com S Pen. Confira se o módulo está ativo no mundo (**Manage Modules**). Se ainda assim não aparecer, vá em **Configure Settings → RPGzada Mobile → Interface de celular** e escolha **Sempre ligada**.
</details>

<details>
<summary><b>Quero voltar para a interface normal no celular</b></summary>

Use **Mais → Interface de computador**. Para ligar de novo: **Configure Settings → RPGzada Mobile → Interface de celular → Automático**.
</details>

<details>
<summary><b>O mapa está travando ou a bateria acaba rápido (ou a imagem ficou feia)</b></summary>

Use **Mais → Qualidade gráfica**. **Baixa** ou **Média** deixam o celular leve. Se a imagem ficou ruim, escolha **Alta** ou **Máxima** e ligue **Resolução total da tela**.
</details>

<details>
<summary><b>Toquei no chão e meu token andou sem eu querer</b></summary>

Desligue o botão 👣 **Tocar para mover** no canto do mapa. Você continua podendo arrastar o token com o dedo.
</details>

<details>
<summary><b>Apareceu o aviso de "1024px por 768px"</b></summary>

O Foundry não carrega módulos nas telas de login (`/join`) e de configuração (`/setup`) normais, então o aviso continua aparecendo nelas. Use as telas do módulo, que não têm o aviso:

- **Login:** `https://SEU-SERVIDOR/modules/rpgzada-mobile/login.html`
- **Configuração:** `https://SEU-SERVIDOR/modules/rpgzada-mobile/setup.html`

Dentro do jogo, o módulo remove o aviso sozinho. O botão **Mais → Sair** já leva à tela de login do módulo, e o app instalado sempre abre nela.
</details>

<details>
<summary><b>A configuração do servidor fica pequena e mostra o aviso de 1024 × 768</b></summary>

O Foundry não carrega módulos na página `/setup`. Por isso o módulo tem uma **configuração em modo celular**, que abre a mesma página sem o aviso, em tela cheia e com segurar = clique direito:

```
https://SEU-SERVIDOR/modules/rpgzada-mobile/setup.html
```

Ela também abre pela tela de entrada, em **Administração do servidor → Abrir configuração do servidor**. Quando você inicia um mundo por ali, o app vai sozinho para a tela de entrada.
</details>

<details>
<summary><b>No iPhone não fica em tela cheia</b></summary>

O Safari não deixa páginas da web ocuparem a tela inteira. **Instale como app** (Compartilhar → Adicionar à Tela de Início): o app abre sem as barras do Safari.
</details>

<details>
<summary><b>Não consigo colocar o token de um ator no mapa</b></summary>

Em **Mais → Atores**, segure o ator e escolha **Colocar no mapa**, depois toque no mapa. Se a opção não aparecer para um jogador, o mestre precisa liberar **Criar novos tokens** em **Configurações → Permissões**.
</details>

<details>
<summary><b>Encontrei um problema</b></summary>

No jogo, abra **Mais → Diagnóstico** e toque em **Abrir issue no GitHub**: a issue já vem com as versões, o aparelho, as configurações e os erros recentes. O endereço do servidor e o nome do mundo ficam de fora. Conte o que aconteceu e, se puder, anexe um print.
</details>

---

## 🛠️ Para desenvolvedores

<details>
<summary><b>Estrutura do código</b></summary>

```
module.json              manifesto do módulo
login.html               tela de entrada do celular
setup.html               configuração do servidor em modo celular
scripts/
  main.js                ponto de entrada: decide o que ligar e em qual hook
  config.js              configurações e detecção de celular e toque
  viewport.js            meta viewport, app instalável, aviso de resolução
  touch-canvas.js        gestos no mapa (pan, pinça, toque, segurar, medir, alvo)
  view-math.js           contas da câmera, testáveis sem o Foundry
  touch-ui.js            segurar = clique direito, segurar e arrastar = arrastar e soltar
  shell.js               barra inferior, painéis, botões do mapa, menu Mais
  sheet.js               ficha de celular do D&D 5e (3.x, 4.x e 5.x)
  fullscreen.js          cartão de tela cheia e trava de paisagem
  login.js               tela de entrada (GET /join, socket getJoinData, POST /join)
  setup.js               abre /setup num frame do mesmo site e o adapta
  quiet.js               remove o aviso de 1024 × 768
  screen-fit.js          escala automática + manual, e teclado só ao tocar no chat
  session.js             tela sempre ligada e reconexão
  image-viewer.js        imagens em tela cheia com pinça
  token-panel.js         painel rápido do token (barras e condições)
  diagnostics.js         relatório de diagnóstico e captura de erros
  whats-new.js           janela de novidades (lê changelog.json)
changelog.json           novidades de cada versão (pt e en), a mais nova primeiro
vendor/socket.io.min.js  cliente Socket.IO 4 (MIT) para a tela de entrada
styles/mobile.css        visual do jogo (retrato e paisagem)
styles/gate.css          cartão de tela cheia
styles/login.css         visual da tela de entrada
lang/                    pt-BR e en
tests/                   testes com um Foundry simulado
```
</details>

<details>
<summary><b>Como os gestos do mapa funcionam</b></summary>

Todo toque no `<canvas id="board">` é interceptado em `window`, na fase de captura, **antes do PIXI**. Esse listener é registrado no hook `init`, antes de o Foundry criar o canvas, por isso sempre roda primeiro.

- Se o dedo cai em algo interativo (token, porta, nota), ou numa camada que não é a de tokens, o toque é **reenviado como mouse**. Assim tudo o que o Foundry faz com mouse continua funcionando, inclusive a régua e a colisão com paredes.
- Se cai no **chão vazio**, o módulo trata o gesto: mover o mapa, tocar ou segurar.
- **Dois dedos** sempre fazem pinça, e cancelam um arraste já começado.

Canetas (Apple Pencil, S Pen) não são interceptadas e funcionam como mouse.
</details>

<details>
<summary><b>Testes</b></summary>

```bash
npm install
npm test
```

Os testes rodam com jsdom e um Foundry v13 e um dnd5e simulados. Eles cobrem o pan, a pinça, o tocar para mover, os toques longos, a ficha, as abas, o arrastar e soltar, a detecção de celular, o cartão de tela cheia e a tela de entrada.

Para depurar no aparelho de verdade:

- **Android:** ative a depuração USB e abra `chrome://inspect` no computador.
- **iPhone:** em Ajustes → Safari → Avançado, ligue o Web Inspector; no Mac, use Safari → Desenvolvedor.

No console, `game.modules.get("rpgzada-mobile").api` expõe o estado do módulo.
</details>

<details>
<summary><b>Publicar uma versão nova</b></summary>

1. Aumente o `"version"` no `module.json` (por exemplo, de `0.7.0` para `0.7.1`).
2. Adicione as novidades no **início** do `changelog.json`, em português (`pt`) e inglês (`en`). É esse texto que aparece na janela de novidades. Os testes falham se a versão nova não estiver lá.
3. Envie para a branch `main`.

A Action [**Release**](.github/workflows/release.yml) percebe a versão nova, gera o `module.zip` e publica a release `v0.1.1` com o `module.json`. Em um ou dois minutos o Foundry oferece a atualização. Um push sem mudar a versão não publica nada.
</details>

---

<div align="center">
<sub>Feito para a mesa da RPGzada 🎲 · Foundry VTT v13 (v14 em beta) · D&D 5e · Fabula Ultima</sub>
</div>
