/* ES5 locale layer for high-use navigation, visible status, and help.
 * Deliberately separate from the English command model: no translated label is
 * an input to a saved board, Remote packet, gesture handler, or search key.
 */
(function(root,doc){
 'use strict';
 var core=root.DilapidatedLanguage,picker=doc.getElementById('lhLanguage');
 if(!core||!picker||root.DilapidatedAccessibility)return;
 var keys=["Menu","Close","Help and keyboard shortcuts","Boards and files","Pyramids and structures","Game boards and grids","Interactive toys","Zendo stones and secret rule cards","Calibration and display","Remote table","Help and reference","Find a command","No commands match your search","matching menu commands","Controls and shortcuts","Touch","Keyboard","Board safety","Close help","Remote disconnected.","Toys inactive.","Saved board needs recovery","Language","Done","on","off","active","Table Display","Controller","Pairing code","Connect Remote","Open selected","Save named board","Show Zendo rule cards","Detailed reference in English","Help: essential gestures","Help: keyboard shortcuts","Help: storage and pairing","Status","Connected to encrypted relay. Waiting for peer...","Connecting to encrypted relay...","Remote paired. This tablet is the Table Display.","Remote paired. Waiting for the Table Display board...","Controller connected. Changes and timer/sweep visuals are sent to the Table Display.","Multiple Remote Controllers detected. Lightweight Remote supports one Controller per session. Reconnect using a new pairing code.","Peer changed Remote roles. Disconnect and reconnect with opposite roles. Local board preserved.","Remote requires browser Web Crypto. Older Safari may not support it.","Display controls unlock after an authoritative board seed.","Select a pyramid on this Controller to target a ripple.","Table input: locked","Table input: enabled","Table pyramids: visible","Table pyramids: hidden","Enter a six-character pairing code.","Deriving encrypted pairing key...","Board imported."];
 var values={"es":["Menú","Cerrar","Ayuda y atajos de teclado","Tableros y archivos","Pirámides y estructuras","Tableros y cuadrículas","Juguetes interactivos","Piedras Zendo y reglas secretas","Calibración y pantalla","Mesa remota","Ayuda y referencia","Buscar un comando","Ningún comando coincide con la búsqueda","comandos coincidentes","Controles y atajos","Táctil","Teclado","Seguridad del tablero","Cerrar ayuda","Remoto desconectado.","Juguetes inactivos.","El tablero guardado necesita recuperación","Idioma","Listo","activado","desactivado","activo","Pantalla de mesa","Controlador","Código de emparejamiento","Conectar remoto","Abrir seleccionado","Guardar tablero con nombre","Mostrar tarjetas de reglas Zendo","Referencia detallada en inglés","Ayuda: gestos esenciales","Ayuda: atajos de teclado","Ayuda: almacenamiento y conexión","Estado","Conectado al relé cifrado. Esperando al otro dispositivo…","Conectando al relé cifrado…","Remoto emparejado. Esta tableta es la pantalla de mesa.","Remoto emparejado. Esperando el tablero de la pantalla de mesa…","Controlador conectado. Los cambios y las animaciones del temporizador y barrido se envían a la pantalla de mesa.","Se han detectado varios controladores remotos. Esta edición solo admite uno por sesión. Vuelve a conectar con otro código.","El otro dispositivo cambió de función. Desconecta y vuelve a emparejar con funciones opuestas. Se conservó el tablero local.","El remoto requiere criptografía web. Es posible que Safari antiguo no la admita.","Los controles de la pantalla se activan al recibir el tablero inicial autorizado.","Selecciona una pirámide en el controlador para aplicar una onda.","Entrada en la mesa: bloqueada","Entrada en la mesa: habilitada","Pirámides de la mesa: visibles","Pirámides de la mesa: ocultas","Introduce un código de seis caracteres.","Creando clave de emparejamiento cifrada…","Tablero importado."],"ja":["メニュー","閉じる","ヘルプとキーボード操作","ボードとファイル","ピラミッドと構造","ゲーム盤とグリッド","対話型のトイ","Zendoの石と秘密ルール","調整と表示","リモートテーブル","ヘルプと参照","コマンドを検索","一致するコマンドがありません","件の一致するコマンド","操作とショートカット","タッチ","キーボード","ボードの安全性","ヘルプを閉じる","リモートは切断されています。","トイは停止中です。","保存済みボードの復元が必要です","言語","完了","オン","オフ","作動中","テーブル表示","コントローラー","ペアリングコード","リモート接続","選択項目を開く","名前付きボードを保存","Zendoルールカードを表示","詳細な英語の説明","ヘルプ：基本ジェスチャー","ヘルプ：キーボード操作","ヘルプ：保存と接続","状態","暗号化中継に接続しました。相手の端末を待機中…","暗号化中継に接続中…","リモート接続済み。この端末がテーブル表示です。","リモート接続済み。テーブル表示からのボードを待機中…","コントローラー接続済み。変更とタイマー／スイープ映像を表示端末に送信します。","複数のコントローラーを検出しました。軽量版では一度に一台のみ接続できます。別のコードで接続し直してください。","相手が役割を変更しました。切断し、役割を逆にして再接続してください。端末のボードは維持しました。","リモートには Web Crypto が必要です。古い Safari では利用できない場合があります。","表示端末から初期ボードを受信すると操作できるようになります。","波紋を付けるピラミッドをコントローラー上で選択してください。","テーブル操作：ロック中","テーブル操作：許可","テーブルのピラミッド：表示","テーブルのピラミッド：非表示","6文字のペアリングコードを入力してください。","暗号化ペアリング鍵を生成中…","ボードを読み込みました。"],"de":["Menü","Schließen","Hilfe und Tastenkürzel","Bretter und Dateien","Pyramiden und Strukturen","Spielbretter und Raster","Interaktive Spielzeuge","Zendo-Steine und geheime Regeln","Kalibrierung und Anzeige","Remote-Tisch","Hilfe und Nachschlagen","Befehl suchen","Kein Befehl entspricht der Suche","passende Menübefehle","Steuerung und Kürzel","Berührung","Tastatur","Sicherheit der Spielbretter","Hilfe schließen","Remote getrennt.","Spielzeuge inaktiv.","Gespeichertes Brett muss wiederhergestellt werden","Sprache","Fertig","ein","aus","aktiv","Tischanzeige","Steuerung","Kopplungscode","Remote verbinden","Auswahl öffnen","Brett unter Namen speichern","Zendo-Regelkarten anzeigen","Ausführliche Referenz auf Englisch","Hilfe: grundlegende Gesten","Hilfe: Tastenkürzel","Hilfe: Speicherung und Kopplung","Status","Mit verschlüsseltem Relay verbunden. Warte auf Gegenstelle…","Verbinde mit verschlüsseltem Relay…","Remote gekoppelt. Dieses Tablet ist die Tischanzeige.","Remote gekoppelt. Warte auf das Brett der Tischanzeige…","Steuerung verbunden. Änderungen und Timer-/Sweep-Bilder werden an die Tischanzeige gesendet.","Mehrere Remote-Steuerungen erkannt. Die schlanke Version erlaubt nur eine Steuerung pro Sitzung. Mit neuem Code erneut verbinden.","Die Gegenstelle hat die Rolle gewechselt. Trennen und mit umgekehrten Rollen neu verbinden. Lokales Brett bleibt erhalten.","Remote benötigt Web Crypto. Älteres Safari unterstützt dies möglicherweise nicht.","Die Anzeigesteuerung wird nach Empfang des autoritativen Startbretts freigeschaltet.","Für einen Ripple zuerst eine Pyramide auf der Steuerung auswählen.","Tischeingabe: gesperrt","Tischeingabe: erlaubt","Tischpyramiden: sichtbar","Tischpyramiden: ausgeblendet","Sechsstelligen Kopplungscode eingeben.","Verschlüsselten Kopplungsschlüssel ableiten…","Brett importiert."],"fr":["Menu","Fermer","Aide et raccourcis clavier","Plateaux et fichiers","Pyramides et structures","Plateaux de jeu et grilles","Jouets interactifs","Pierres Zendo et règles secrètes","Calibrage et affichage","Table à distance","Aide et référence","Rechercher une commande","Aucune commande ne correspond","commandes correspondantes","Commandes et raccourcis","Tactile","Clavier","Sécurité du plateau","Fermer l’aide","Connexion distante interrompue.","Jouets inactifs.","Le plateau enregistré doit être récupéré","Langue","Terminé","activé","désactivé","actif","Affichage de table","Contrôleur","Code d’association","Connecter à distance","Ouvrir la sélection","Enregistrer un plateau nommé","Afficher les cartes de règles Zendo","Référence détaillée en anglais","Aide : gestes essentiels","Aide : raccourcis clavier","Aide : sauvegarde et connexion","État","Connecté au relais chiffré. En attente de l’autre appareil…","Connexion au relais chiffré…","Appairage à distance effectué. Cette tablette est l’affichage de table.","Appairage à distance effectué. En attente du plateau de l’affichage…","Contrôleur connecté. Les modifications et animations du minuteur/balayage sont transmises à l’affichage de table.","Plusieurs contrôleurs détectés. Cette édition ne permet qu’un contrôleur par session. Reconnectez-vous avec un autre code.","L’autre appareil a changé de rôle. Déconnectez-vous puis associez des rôles opposés. Le plateau local est conservé.","La connexion distante exige Web Crypto. Les anciens Safari peuvent ne pas le prendre en charge.","Les commandes d’affichage s’activent après réception du plateau initial autorisé.","Sélectionnez une pyramide sur le contrôleur pour cibler une onde.","Saisie sur la table : verrouillée","Saisie sur la table : autorisée","Pyramides de la table : visibles","Pyramides de la table : masquées","Saisissez un code d’association à six caractères.","Création de la clé de chiffrement…","Plateau importé."],"nl":["Menu","Sluiten","Hulp en sneltoetsen","Borden en bestanden","Piramides en structuren","Spelborden en rasters","Interactief speelgoed","Zendo-stenen en geheime regels","Kalibratie en scherm","Bord op afstand","Hulp en naslag","Zoek een opdracht","Geen overeenkomende opdrachten","overeenkomende opdrachten","Bediening en sneltoetsen","Aanraken","Toetsenbord","Veiligheid van het bord","Hulp sluiten","Verbinding verbroken.","Speelgoed inactief.","Opgeslagen bord moet worden hersteld","Taal","Gereed","aan","uit","actief","Bordscherm","Besturing","Koppelcode","Op afstand verbinden","Selectie openen","Bord met naam opslaan","Zendo-regelkaarten tonen","Uitgebreide uitleg in het Engels","Hulp: belangrijke gebaren","Hulp: sneltoetsen","Hulp: opslag en koppelen","Status","Verbonden met versleuteld relais. Wachten op ander apparaat…","Verbinden met versleuteld relais…","Remote gekoppeld. Deze tablet is het bordscherm.","Remote gekoppeld. Wachten op het bord van het scherm…","Besturing verbonden. Wijzigingen en timer-/sweepbeelden worden naar het bordscherm verzonden.","Meerdere afstandsbedieningen gevonden. Deze lichte editie ondersteunt één besturing per sessie. Verbind opnieuw met een andere code.","Het andere apparaat veranderde van rol. Verbreek de verbinding en koppel opnieuw met omgekeerde rollen. Het lokale bord blijft intact.","Remote vereist Web Crypto. Oudere Safari-versies ondersteunen dit mogelijk niet.","Schermbediening wordt ontgrendeld na ontvangst van het gezaghebbende beginbord.","Selecteer een piramide op de besturing voor een golf.","Bordinvoer: vergrendeld","Bordinvoer: toegestaan","Bordpiramides: zichtbaar","Bordpiramides: verborgen","Voer een koppelcode van zes tekens in.","Versleutelde koppelsleutel afleiden…","Bord geïmporteerd."],"pt":["Menu","Fechar","Ajuda e atalhos de teclado","Tabuleiros e arquivos","Pirâmides e estruturas","Tabuleiros e grades","Brinquedos interativos","Pedras Zendo e regras secretas","Calibração e tela","Mesa remota","Ajuda e referência","Buscar comando","Nenhum comando corresponde à busca","comandos encontrados","Controles e atalhos","Toque","Teclado","Segurança do tabuleiro","Fechar ajuda","Remoto desconectado.","Brinquedos inativos.","O tabuleiro salvo precisa de recuperação","Idioma","Concluído","ligado","desligado","ativo","Tela da mesa","Controlador","Código de pareamento","Conectar remoto","Abrir selecionado","Salvar tabuleiro com nome","Mostrar cartões de regras Zendo","Referência detalhada em inglês","Ajuda: gestos essenciais","Ajuda: atalhos de teclado","Ajuda: armazenamento e pareamento","Estado","Conectado ao retransmissor criptografado. Aguardando outro dispositivo…","Conectando ao retransmissor criptografado…","Remoto pareado. Este tablet é a tela da mesa.","Remoto pareado. Aguardando o tabuleiro da tela…","Controlador conectado. Alterações e animações do temporizador/varredura são enviadas à tela da mesa.","Vários controladores remotos detectados. Esta edição permite apenas um por sessão. Reconecte com outro código.","O outro dispositivo mudou de função. Desconecte e pareie novamente com funções opostas. O tabuleiro local foi preservado.","O remoto exige Web Crypto. O Safari antigo talvez não seja compatível.","Os controles da tela são liberados após receber o tabuleiro inicial autorizado.","Selecione uma pirâmide no controlador para direcionar uma onda.","Entrada na mesa: bloqueada","Entrada na mesa: permitida","Pirâmides da mesa: visíveis","Pirâmides da mesa: ocultas","Insira um código de pareamento de seis caracteres.","Derivando chave de pareamento criptografada…","Tabuleiro importado."],"zh":["菜单","关闭","帮助与键盘快捷键","棋盘和文件","金字塔和结构","游戏棋盘与网格","交互玩具","Zendo 棋子与秘密规则","校准与显示","远程桌面","帮助与参考","搜索命令","没有匹配的命令","条匹配的菜单命令","控制与快捷键","触摸","键盘","棋盘安全","关闭帮助","远程连接已断开。","玩具未启动。","已保存的棋盘需要恢复","语言","完成","开","关","运行中","桌面显示端","控制端","配对码","连接远程","打开所选","保存命名棋盘","显示 Zendo 规则卡","详细英文参考","帮助：基本手势","帮助：键盘快捷键","帮助：存储与配对","状态","已连接加密中继，正在等待另一设备…","正在连接加密中继…","远程配对成功。此平板为桌面显示端。","远程配对成功。正在等待显示端发送棋盘…","控制端已连接。更改以及计时器和扫描动画将发送到桌面显示端。","检测到多个远程控制端。轻量版每次只支持一个控制端。请使用新的配对码重新连接。","另一设备已切换角色。请断开连接，使用相反角色重新配对。本地棋盘已保留。","远程功能需要 Web Crypto。旧版 Safari 可能不支持。","收到具有权威性的初始棋盘后，显示控制功能才会解锁。","请先在控制端选择一个金字塔，以便添加波纹。","桌面输入：已锁定","桌面输入：已启用","桌面金字塔：可见","桌面金字塔：隐藏","请输入六字符配对码。","正在生成加密配对密钥…","已导入棋盘。"],"it":["Menu","Chiudi","Guida e scorciatoie da tastiera","Tabelloni e file","Piramidi e strutture","Tabelloni e griglie","Giochi interattivi","Pietre Zendo e regole segrete","Calibrazione e schermo","Tavolo remoto","Guida e riferimento","Cerca un comando","Nessun comando corrispondente","comandi corrispondenti","Comandi e scorciatoie","Tocco","Tastiera","Sicurezza del tabellone","Chiudi guida","Remoto disconnesso.","Giochi inattivi.","Il tabellone salvato richiede il ripristino","Lingua","Fatto","attivo","disattivo","in corso","Schermo del tavolo","Controller","Codice di abbinamento","Connetti remoto","Apri selezionato","Salva tabellone con nome","Mostra le carte delle regole Zendo","Riferimento dettagliato in inglese","Guida: gesti essenziali","Guida: scorciatoie da tastiera","Guida: salvataggio e abbinamento","Stato","Connesso al relay cifrato. In attesa dell’altro dispositivo…","Connessione al relay cifrato…","Remoto abbinato. Questo tablet è lo schermo del tavolo.","Remoto abbinato. In attesa del tabellone dello schermo…","Controller connesso. Modifiche e animazioni del timer e della scansione vengono inviate allo schermo del tavolo.","Rilevati più controller remoti. La versione leggera ne consente uno per sessione. Riconnetti con un altro codice.","L’altro dispositivo ha cambiato ruolo. Disconnetti e abbina ruoli opposti. Il tabellone locale è stato conservato.","La modalità remota richiede Web Crypto. Safari meno recenti potrebbero non supportarlo.","I comandi dello schermo si attivano dopo aver ricevuto il tabellone iniziale autorevole.","Seleziona una piramide sul controller per applicare un’onda.","Input sul tavolo: bloccato","Input sul tavolo: abilitato","Piramidi del tavolo: visibili","Piramidi del tavolo: nascoste","Inserisci un codice di abbinamento di sei caratteri.","Generazione della chiave di abbinamento cifrata…","Tabellone importato."],"tok":["lipu lawa","o pini","nasin kepeken en nena pi ilo sitelen","supa musi en lipu","kiwen mute en kulupu","supa musi en linja","ilo musi pali","kiwen Zendo en lawa len","pona e suli en lukin","supa pi lawa weka","nasin sona","o alasa e pali","pali ala li sama nimi alasa","pali li sama alasa","nasin lawa","luka","ilo sitelen","o awen e supa","o pini e nasin sona","ilo lawa weka li pini.","ilo musi li lape.","supa awen li wile pona","toki","pini","lon","ala","li pali","ilo lukin pi supa","ilo lawa","nimi pi kama wan","o kama wan pi lawa weka","o open e ni","o awen e supa nimi","o lukin e lipu lawa Zendo","nasin pi toki Inli","nasin: tawa luka","nasin: ilo sitelen","nasin: awen en kama wan","sona","ilo li kama wan lon nasin len. ona li awen e ilo ante…","ilo li alasa e nasin len…","ilo tu li kama wan. ilo ni li ilo lukin pi supa.","ilo tu li kama wan. ilo ni li awen e supa tan ilo lukin…","ilo lawa li kama wan. ona li pana e ante en sitelen tawa ilo lukin pi supa.","ilo lawa mute li lon. ilo ni li ken kepeken ilo lawa wan taso. o kama wan sin kepeken nimi ante.","ilo ante li ante e pali ona. o pini e kama wan; o kama wan sin kepeken pali ante. supa lon ilo ni li awen.","lawa weka li wile e ilo len Web Crypto. Safari majuna li ken ala kepeken ona.","ilo lawa pi ilo lukin li open lon tenpo ni: supa nanpa wan li kama.","o kama jo e kiwen lon ilo lawa. ni la sina ken pana e sike tawa ona.","lawa pi supa: pini","lawa pi supa: ken","kiwen pi supa: ken lukin","kiwen pi supa: len","o pana e nimi pi sitelen luka wan.","ilo li pali e nimi len pi kama wan…","supa li kama lon."]},guides={"es":["Toca una pieza para seleccionarla. Arrastra para moverla; toca dos veces un espacio vacío para añadirla. Una mano inclina o levanta; dos dedos mueven y giran. Deshacer revierte el último gesto.","? o F1 abre la ayuda; Esc cierra. Control o Comando + Z deshace; Mayúsculas + Z rehace. Las flechas mueven la pieza y los corchetes la giran.","Los tableros se guardan en este dispositivo: exporta copias para conservarlas. Mide la barra de 50 mm con una regla real. Para remoto, usa funciones opuestas y espera la copia inicial del lado de pantalla."],"ja":["ピースをタップして選択し、ドラッグで移動します。空白をダブルタップして追加します。指一本で倒す・立てる操作、二本指で移動と回転ができます。元に戻すで取り消せます。","? または F1 でヘルプ、Esc で閉じます。Control または Command + Z で元に戻し、Shift + Z でやり直します。矢印で移動し、角括弧で回転します。","ボードは端末内に保存されます。必ず書き出して予備を保管してください。50 mm のバーを実際の定規で確認してください。リモート接続では逆の役割を選び、表示側からの初期ボードを待ちます。"],"de":["Teil antippen und zum Bewegen ziehen. Auf eine leere Stelle doppeltippen, um ein Teil hinzuzufügen. Ein Finger kippt oder richtet auf; zwei Finger bewegen und drehen. Rückgängig nimmt die letzte Geste zurück.","? oder F1 öffnet die Hilfe, Esc schließt sie. Strg oder Befehl + Z macht rückgängig, Umschalt + Z wiederholt. Pfeiltasten verschieben Teile; eckige Klammern drehen sie.","Bretter werden auf diesem Gerät gespeichert: Kopien exportieren. Den 50-mm-Balken mit einem echten Lineal messen. Für Remote entgegengesetzte Rollen wählen und die erste Kopie vom Tischdisplay abwarten."],"fr":["Touchez une pièce pour la sélectionner et glissez pour la déplacer. Touchez deux fois un espace vide pour en ajouter une. Un doigt permet d’incliner ou de redresser ; deux doigts déplacent et tournent. Annuler rétablit le geste précédent.","? ou F1 ouvre l’aide ; Échap ferme. Contrôle ou Commande + Z annule ; Majuscule + Z rétablit. Les flèches déplacent la pièce et les crochets la tournent.","Les plateaux restent sur cet appareil : exportez des copies. Vérifiez la barre de 50 mm avec une vraie règle. À distance, choisissez des rôles opposés et attendez le plateau initial envoyé par l’affichage."],"nl":["Tik op een stuk om het te kiezen en sleep om het te verplaatsen. Dubbeltik op leeg vlak om toe te voegen. Met één vinger kantelen of rechtzetten; met twee vingers verplaatsen en draaien. Ongedaan maken herstelt de vorige handeling.","? of F1 opent de hulp; Esc sluit. Control of Command + Z maakt ongedaan; Shift + Z herhaalt. Pijltoetsen bewegen het stuk, vierkante haken draaien het.","Borden worden op dit apparaat opgeslagen: exporteer kopieën. Meet de balk van 50 mm met een echte liniaal. Kies voor Remote tegengestelde rollen en wacht op het eerste bord van het scherm."],"pt":["Toque uma peça para selecionar e arraste para mover. Toque duas vezes no espaço vazio para adicionar. Um dedo inclina ou levanta; dois dedos movem e giram. Desfazer reverte o último gesto.","? ou F1 abre a ajuda; Esc fecha. Control ou Command + Z desfaz; Shift + Z refaz. Setas movem a peça e colchetes a giram.","Os tabuleiros ficam neste dispositivo: exporte cópias. Confira a barra de 50 mm com uma régua real. Para remoto, escolha funções opostas e espere o tabuleiro inicial enviado pela tela."],"zh":["点击棋子进行选择，拖动棋子进行移动；双击空白位置添加棋子。单指可倾倒或竖立，双指可移动并旋转。撤销可以恢复上一步操作。","按 ? 或 F1 打开帮助，按 Esc 关闭。Control 或 Command + Z 撤销，Shift + Z 重做。方向键移动，方括号键旋转。","棋盘保存在此设备上，请导出备份。用真实直尺核对 50 毫米标尺。远程连接时请选择相反的角色，并等待显示端发送初始棋盘。"],"it":["Tocca un pezzo per selezionarlo e trascina per spostarlo. Tocca due volte uno spazio vuoto per aggiungerne uno. Un dito inclina o rialza; due dita spostano e ruotano. Annulla ripristina il gesto precedente.","? o F1 apre la guida; Esc chiude. Control o Command + Z annulla, Maiusc + Z ripete. Le frecce spostano il pezzo e le parentesi quadre lo ruotano.","I tabelloni sono salvati su questo dispositivo: esporta copie. Verifica la barra da 50 mm con un righello vero. Per il remoto scegli ruoli opposti e attendi il tabellone iniziale inviato dallo schermo."],"tok":["o luka e kiwen la sina kama jo e ona. o tawa e ona kepeken luka. o luka tu e ma weka la kiwen sin li kama. luka wan li ante e kiwen; luka tu li tawa li sike e ona. pali pi weka ante li pona e pali pini.","nena ? anu F1 li open e nasin sona. nena Esc li pini. nena Control anu Command en Z li weka e ante. nena pi nasin li tawa e kiwen; nena [ en ] li sike e ona.","supa musi li awen lon ilo ni. o pana e lipu awen tawa ma ante. o kipisi e palisa 50 mm kepeken ilo kipisi lon. lon lawa weka la o pana e nasin ante lon ilo tu; o awen e supa sin tan ilo lukin."]};
 var catalog={},code='en',lastSource={},lastShown={},watchers=[];
 for(var locale in values)if(Object.prototype.hasOwnProperty.call(values,locale)){
  catalog[locale]={};
  for(var n=0;n<keys.length;n++)catalog[locale][keys[n]]=values[locale][n];
 }
 function tr(key){
  if(code==='en')return key;
  var own=catalog[code]||{};
  return Object.prototype.hasOwnProperty.call(own,key)?own[key]:core.translate(key);
 }
 function setText(element,english){
  if(!element)return;
  var next=tr(english);
  if(element.textContent!==next)element.textContent=next;
  element.setAttribute('lang',next===english?'en':code);
 }
 function label(id,english){
  setText(doc.getElementById(id),english);
 }
 function sourceText(el,id){
  var text=el.textContent||'';
  if(text===lastShown[id]&&Object.prototype.hasOwnProperty.call(lastSource,id))
   return lastSource[id];
  lastSource[id]=text;
  return text;
 }
 function message(english){
  if(code==='en')return english;
  if(!english)return english;
  if(english==='No commands match your search')return tr(english);
  var count=/^(\d+) matching menu commands$/.exec(english);
  if(count)return count[1]+' '+tr('matching menu commands');
  var chunks=english.split(' | '),translated=[];
  for(var i=0;i<chunks.length;i++){
   var part=chunks[i],known=tr(part);
   if(known!==part){translated.push(known);continue;}
   var state=/^(.+?): (on|off)$/.exec(part);
   if(state){translated.push(tr(state[1])+': '+tr(state[2]));continue;}
   var active=/^(.+) active$/.exec(part);
   if(active){translated.push(tr(active[1])+' '+tr('active'));continue;}
   var seconds=/^(Turn Timer): (\d+)s$/.exec(part);
   if(seconds){translated.push(tr(seconds[1])+': '+seconds[2]+'s');continue;}
   var importSuccess=/^Board imported\.$/.exec(part);
   if(importSuccess){translated.push(tr('Board imported.'));continue;}
   translated.push(part);
  }
  return translated.join(' | ');
 }
 function status(id){
  var el=doc.getElementById(id);if(!el)return;
  var source=sourceText(el,id),next=message(source);
  lastShown[id]=next;
  if(el.textContent!==next)el.textContent=next;
  el.setAttribute('lang',next===source?'en':code);
 }
 function onStatus(id){
  var el=doc.getElementById(id);
  if(!el)return;
  status(id);
  if(root.MutationObserver){
   var observer=new root.MutationObserver(function(){status(id);});
   observer.observe(el,{childList:true,characterData:true,subtree:true});
   watchers.push(observer);
  }
 }
 var liveIds=['entropy','redSweep','breathing','nestCycle','radar','heartbeat',
  'triangleBounce','squareChase','ghostPaths','eventZone','constellation',
  'cornerRicochet','sideGuns','toyStatus'];
 function live(id,english){
  // Cache unchanged source text: animation ticks must not trigger translation work.
  if(lastSource[id]===String(english)&&Object.prototype.hasOwnProperty.call(lastShown,id))return lastShown[id];
  lastSource[id]=String(english);
  var next=message(String(english));
  lastShown[id]=next;
  return next;
 }
 var sectionIds=['file','edit','boards','toys','zendo','display','remote','instructions'];
 var headings=['Boards and files','Pyramids and structures','Game boards and grids',
  'Interactive toys','Zendo stones and secret rule cards','Calibration and display',
  'Remote table','Help and reference'];
 var staticButtons={
  'helpToggle':'Help and keyboard shortcuts','close':'Close',
  'helpClose':'Close help','saveNamed':'Save named board',
  'loadNamed':'Open selected','lhOpenZendoRules':'Show Zendo rule cards',
  'remoteConnect':'Connect Remote','needleDialClose':'Done',
  'helpTitle':'Controls and shortcuts','recoveryTitle':'Saved board needs recovery'
 };
 function staticLabels(){
  var search=doc.getElementById('lhMenuSearch');
  if(search){
   search.setAttribute('placeholder',tr('Find a command'));
   search.setAttribute('aria-label',tr('Find a command'));
  }
  var menu=doc.getElementById('menu');
  // Preserve the existing toolbar title span, which conveys app identity.
  if(menu&&menu.querySelector){
   var span=menu.querySelector('.lhToolbarTitle');
   if(span){
    for(var child=menu.firstChild;child&&child!==span;child=child.nextSibling)
     if(child.nodeType===3)child.nodeValue='\u2630 '+tr('Menu');
   }
   menu.setAttribute('aria-label',tr('Menu'));
   menu.setAttribute('title',tr('Menu'));
  }
  var undo=doc.getElementById('undo'),redo=doc.getElementById('redo');
  if(undo){undo.setAttribute('aria-label',core.translate('Undo'));undo.setAttribute('title',core.translate('Undo'));}
  if(redo){redo.setAttribute('aria-label',core.translate('Redo'));redo.setAttribute('title',core.translate('Redo'));}
  var nav=doc.getElementById('lhMenuNavigation');
  if(nav)nav.setAttribute('aria-label',tr('Menu'));
  var languageLabel=doc.getElementById('lhLanguageLabel');
  if(languageLabel&&languageLabel.firstChild&&languageLabel.firstChild.nodeType===3)
   languageLabel.firstChild.nodeValue=tr('Language')+' / Language ';
  picker.setAttribute('aria-label',tr('Language'));
  for(var r=0;r<2;r++){
   var opt=doc.getElementById('remoteRole');
   if(opt&&opt.options&&opt.options[r])opt.options[r].textContent=
    tr(r===0?'Table Display':'Controller');
  }
  var remoteLabel=doc.getElementById('remoteRole'),codeLabel=doc.getElementById('remoteCode');
  if(remoteLabel&&remoteLabel.parentNode&&remoteLabel.parentNode.firstChild&&
     remoteLabel.parentNode.firstChild.nodeType===3)
   remoteLabel.parentNode.firstChild.nodeValue=tr('Remote')+' ';
  if(codeLabel&&codeLabel.parentNode&&codeLabel.parentNode.firstChild&&
     codeLabel.parentNode.firstChild.nodeType===3)
   codeLabel.parentNode.firstChild.nodeValue=tr('Pairing code')+' ';
  for(var k=0;k<sectionIds.length;k++){
   var section=doc.getElementById('lhMenuSection-'+sectionIds[k]);
   if(section){
    section.setAttribute('aria-label',tr(headings[k]));
    var heading=section.querySelector('.lhMenuHeading');
    setText(heading,headings[k]);
   }
  }
  for(var id in staticButtons)if(Object.prototype.hasOwnProperty.call(staticButtons,id))
   label(id,staticButtons[id]);
 }
 var summary=doc.createElement('div');
 summary.id='lhLocalizedHelp';summary.setAttribute('role','group');
 var help=doc.querySelector('#keyboardHelp .helpBox');
 if(help)help.insertBefore(summary,help.children[1]||doc.getElementById('helpClose'));
 function helpText(){
  if(!help)return;
  summary.textContent='';
  if(code==='en'){summary.style.display='none';return;}
  summary.style.display='block';summary.setAttribute('lang',code);
  var headings=['Help: essential gestures','Help: keyboard shortcuts',
   'Help: storage and pairing'];
  for(var j=0;j<3;j++){
   var h=doc.createElement('h3'),p=doc.createElement('p');
   h.textContent=tr(headings[j]);p.textContent=guides[code][j];
   summary.appendChild(h);summary.appendChild(p);
  }
  var last=doc.createElement('h3');last.textContent=tr('Detailed reference in English');
  last.setAttribute('lang',code);summary.appendChild(last);
 }
 function apply(){
  code=core.get();if(!catalog[code])code='en';
  staticLabels();helpText();
  var stateIds=['lhMenuSearchStatus','remoteStatus','remoteControlStatus',
   'remoteAllowInput','remoteShowShapes','toyStatus',
   'displayGuideStatus','importStatus','namedStatus','namedPickerStatus',
   'structureStatus','calibrationStatus','zendoStatus','diceStatus','diceStatusSecond',
   'recoveryReason'];
  for(var i=0;i<stateIds.length;i++)status(stateIds[i]);
  for(i=0;i<liveIds.length;i++){
   var id=liveIds[i],el=doc.getElementById(id);
   if(el&&Object.prototype.hasOwnProperty.call(lastSource,id)){
    var rendered=message(lastSource[id]);
    lastShown[id]=rendered;
    if(el.textContent!==rendered)el.textContent=rendered;
   }
  }
 }
 // The core picker handler runs first. Also intercept API-initiated changes.
 var oldSet=core.set;
 core.set=function(value){var selected=oldSet(value);apply();return selected;};
 if(picker.addEventListener)picker.addEventListener('change',apply,false);
 var statusIds=['lhMenuSearchStatus','remoteStatus','remoteControlStatus',
  'remoteAllowInput','remoteShowShapes','toyStatus',
  'displayGuideStatus','importStatus','namedStatus','namedPickerStatus',
  'structureStatus','calibrationStatus','zendoStatus','diceStatus','diceStatusSecond',
  'recoveryReason'];
 for(var i=0;i<statusIds.length;i++)onStatus(statusIds[i]);
 apply();
 root.DilapidatedAccessibility={translate:tr,message:message,live:live,refresh:apply};
})(window,document);
