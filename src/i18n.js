/**
 * 12 languages.  The main catalogue lives in locales.js (117 keys); this file
 * adds the keys the cat version introduces and exposes one translate().
 */
import { LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS, LOCALES, FALLBACK } from './locales.js';

export { LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS };

/* key | ja | en | zh-Hans | zh-Hant | ko | es | pt | fr | de | it | th | id */
const EXTRA_ROWS = `
playTitle|あそぶ|Play|开始游戏|開始遊戲|플레이|Jugar|Jogar|Jouer|Spielen|Gioca|เล่น|Main
catBook|猫図鑑|Cat Book|猫咪图鉴|貓咪圖鑑|고양이 도감|Guía felina|Guia felino|Encyclopédie féline|Katzenbuch|Guida felina|สารานุกรมแมว|Ensiklopedia kucing
collection|コレクション|Collection|收藏|收藏|컬렉션|Colección|Coleção|Collection|Sammlung|Collezione|คอลเลกชัน|Koleksi
catPark|ねこパーク|Cat Park|猫咪公园|貓咪公園|고양이 공원|Parque felino|Parque felino|Parc à chats|Katzenpark|Parco felino|สวนแมว|Taman kucing
pentomino|ペントミノ|Pentomino|五格骨牌|五格骨牌|펜토미노|Pentominós|Pentaminós|Pentaminos|Pentomino|Pentamini|เพนโตมิโน|Pentomino
dailyPuzzle|日替わり|Daily|每日挑战|每日挑戰|오늘의 퍼즐|Reto diario|Desafio diário|Défi du jour|Tagesrätsel|Sfida del giorno|ปริศนาประจำวัน|Teka-teki harian
quiz|クイズ|Quiz|问答|問答|퀴즈|Preguntas|Quiz|Quiz|Quiz|Quiz|แบบทดสอบ|Kuis
settingsTitle|設定|Settings|设置|設定|설정|Ajustes|Configurações|Réglages|Einstellungen|Impostazioni|การตั้งค่า|Pengaturan
poseSit|おすわり|Sit|坐下|坐下|앉기|Sentado|Sentado|Assis|Sitzen|Seduto|นั่ง|Duduk
poseStand|立ち|Stand|站立|站立|서기|De pie|Em pé|Debout|Stehen|In piedi|ยืน|Berdiri
poseLoaf|伏せ|Loaf|趴卧|趴臥|엎드리기|Tumbado|Deitado|Couché|Liegen|Sdraiato|หมอบ|Berbaring
poseWalk|歩き|Walk|行走|行走|걷기|Caminar|Caminhar|Marche|Gehen|Cammina|เดิน|Berjalan
poseStretch|伸び|Stretch|伸懒腰|伸懶腰|기지개|Estirarse|Espreguiçar|Étirement|Strecken|Stretching|ยืดตัว|Mulur
free|無料|Free|免费|免費|무료|Gratis|Grátis|Gratuit|Gratis|Gratis|ฟรี|Gratis
proBadge|PRO|PRO|PRO|PRO|PRO|PRO|PRO|PRO|PRO|PRO|PRO|PRO
chooseCat|猫を選ぼう|Choose a cat|选择猫咪|選擇貓咪|고양이 선택|Elige un gato|Escolha um gato|Choisis un chat|Wähle eine Katze|Scegli un gatto|เลือกแมว|Pilih kucing
choosePose|ポーズを選ぼう|Choose a pose|选择姿势|選擇姿勢|자세 선택|Elige una pose|Escolha uma pose|Choisis une pose|Wähle eine Pose|Scegli una posa|เลือกท่า|Pilih pose
piecesCount|ピース|pieces|块|塊|조각|piezas|peças|pièces|Teile|pezzi|ชิ้น|keping
clearedMark|クリア済み|Cleared|已通关|已通關|완료|Completado|Concluído|Terminé|Geschafft|Completato|ผ่านแล้ว|Selesai
startPuzzle|パズルをはじめる|Start puzzle|开始拼图|開始拼圖|퍼즐 시작|Empezar puzle|Começar quebra-cabeça|Commencer|Puzzle starten|Inizia|เริ่มปริศนา|Mulai
catParkDesc|クリアした猫が公園で遊びます|Your cats play in the park|通关的猫咪会在公园玩|通關的貓咪會在公園玩|클리어한 고양이가 공원에서 놀아요|Tus gatos juegan en el parque|Seus gatos brincam no parque|Tes chats jouent au parc|Deine Katzen spielen im Park|I tuoi gatti giocano al parco|แมวที่ผ่านแล้วจะเล่นในสวน|Kucingmu bermain di taman
parkEmpty|パズルをクリアすると猫が遊びに来ます|Clear a puzzle and cats will come|通关后猫咪会来玩|通關後貓咪會來玩|퍼즐을 완료하면 고양이가 와요|Completa un puzle y vendrán gatos|Complete um quebra-cabeça e os gatos vêm|Termine un puzzle et les chats arrivent|Löse ein Puzzle, dann kommen Katzen|Completa un puzzle e i gatti arrivano|ผ่านปริศนาแล้วแมวจะมา|Selesaikan teka-teki dan kucing datang
chooseParkCats|公園に出す猫を選ぶ|Choose cats for the park|选择要放出的猫|選擇要放出的貓|공원에 보낼 고양이|Elige gatos para el parque|Escolha gatos para o parque|Choisis les chats du parc|Katzen für den Park wählen|Scegli i gatti per il parco|เลือกแมวลงสวน|Pilih kucing untuk taman
tapCatHint|猫をタップすると鳴いたり跳ねたりします|Tap a cat to make it meow and jump|点猫咪会让它叫或跳|點貓咪會讓牠叫或跳|고양이를 누르면 울거나 점프해요|Toca un gato para que maúlle y salte|Toque num gato para miar e pular|Touche un chat pour le faire miauler|Tippe eine Katze an|Tocca un gatto per farlo miagolare|แตะแมวให้ร้องหรือกระโดด|Ketuk kucing agar mengeong
meow|にゃー|Meow|喵|喵|야옹|Miau|Miau|Miaou|Miau|Miao|เมี้ยว|Meong
bookProgress|図鑑|Book|图鉴|圖鑑|도감|Guía|Guia|Encyclopédie|Buch|Guida|สารานุกรม|Buku
discovered|発見|Discovered|已发现|已發現|발견|Descubierto|Descoberto|Découvert|Entdeckt|Scoperto|ค้นพบ|Ditemukan
undiscovered|未発見|Undiscovered|未发现|未發現|미발견|Sin descubrir|Não descoberto|Inconnu|Unentdeckt|Sconosciuto|ยังไม่พบ|Belum ditemukan
origin|原産国・地域|Origin|原产地|原產地|원산지|Origen|Origem|Origine|Herkunft|Origine|ถิ่นกำเนิด|Asal
fact|豆知識|Did you know?|小知识|小知識|상식|Sabías que|Você sabia|Le saviez-vous|Wusstest du|Lo sapevi|รู้ไหม|Tahukah
posesOwned|獲得ポーズ|Poses collected|已获姿势|已獲姿勢|모은 자세|Poses obtenidas|Poses coletadas|Poses obtenues|Posen|Pose raccolte|ท่าที่ได้|Pose didapat
playThisCat|この猫であそぶ|Play this cat|和这只猫玩|和這隻貓玩|이 고양이로 플레이|Jugar con este gato|Jogar com este gato|Jouer ce chat|Mit dieser Katze spielen|Gioca con questo gatto|เล่นกับแมวนี้|Main dengan kucing ini
pentTitle|ペントミノ|Pentomino|五格骨牌|五格骨牌|펜토미노|Pentominós|Pentaminós|Pentaminos|Pentomino|Pentamini|เพนโตมิโน|Pentomino
pentDesc|12種類のピースで長方形を埋めよう。鏡写しや回した同じ解答は1件と数えます。|Fill the rectangle with one of every piece. Reflections count once.|用12种骨牌填满长方形|用12種骨牌填滿長方形|12가지 조각으로 직사각형을 채워요|Rellena el rectángulo con las 12 piezas|Preencha o retângulo com as 12 peças|Remplis le rectangle avec les 12 pièces|Fülle das Rechteck mit allen Teilen|Riempi il rettangolo con i 12 pezzi|เติมสี่เหลี่ยมด้วยชิ้นทั้ง 12|Isi persegi dengan 12 keping
solutionsFound|見つけた解答|Solutions found|已找到答案|已找到答案|찾은 해답|Soluciones|Soluções|Solutions|Lösungen|Soluzioni|คำตอบที่พบ|Solusi ditemukan
pentEasy|はじめの長方形|First rectangle|第一个长方形|第一個長方形|첫 직사각형|Primer rectángulo|Primeiro retângulo|Premier rectangle|Erstes Rechteck|Primo rettangolo|สี่เหลี่ยมแรก|Persegi pertama
pentHard|上級の長方形|Advanced rectangle|高级长方形|高級長方形|고급 직사각형|Rectángulo avanzado|Retângulo avançado|Rectangle avancé|Fortgeschritten|Rettangolo avanzato|สี่เหลี่ยมขั้นสูง|Persegi lanjutan
quizTitle|ねこクイズ|Cat quiz|猫咪问答|貓咪問答|고양이 퀴즈|Quiz felino|Quiz felino|Quiz félin|Katzenquiz|Quiz felino|แบบทดสอบแมว|Kuis kucing
quizName|この猫の名前は？|What is this cat called?|这只猫叫什么？|這隻貓叫什麼？|이 고양이의 이름은?|¿Cómo se llama este gato?|Como se chama este gato?|Comment s’appelle ce chat ?|Wie heißt diese Katze?|Come si chiama?|แมวนี้ชื่ออะไร|Siapa nama kucing ini?
quizOrigin|この猫の原産地は？|Where does this cat come from?|这只猫的原产地？|這隻貓的原產地？|원산지는?|¿De dónde es?|De onde é?|D’où vient-il ?|Woher stammt sie?|Di dove è?|มาจากที่ไหน|Dari mana asalnya?
quizTrait|この猫の特徴は？|Which trait fits this cat?|这只猫的特征？|這隻貓的特徵？|특징은?|¿Qué rasgo tiene?|Qual traço?|Quel trait ?|Welches Merkmal?|Quale tratto?|ลักษณะเด่น|Ciri mana?
quizSilhouette|この影の猫は？|Whose silhouette is this?|这是谁的剪影？|這是誰的剪影？|이 실루엣은?|¿De quién es la silueta?|De quem é a silhueta?|À qui cette silhouette ?|Wessen Silhouette?|Di chi è la sagoma?|เงาของใคร|Siluet siapa?
correctAnswer|正解！|Correct!|正确！|正確！|정답!|¡Correcto!|Certo!|Correct !|Richtig!|Giusto!|ถูกต้อง!|Benar!
answerIs|正解は「|The answer is “|答案是「|答案是「|정답은 「|La respuesta es «|A resposta é “|La réponse est «|Die Antwort ist „|La risposta è «|คำตอบคือ «|Jawabannya “
quizProgress|もんだい|Question|题|題|문제|Pregunta|Pergunta|Question|Frage|Domanda|ข้อ|Soal
collectionTitle|コレクション|Collection|收藏|收藏|컬렉션|Colección|Coleção|Collection|Sammlung|Collezione|คอลเลกชัน|Koleksi
posesCollected|集めたポーズ|Poses collected|收集的姿势|收集的姿勢|모은 자세|Poses reunidas|Poses coletadas|Poses obtenues|Gesammelte Posen|Pose raccolte|ท่าที่สะสม|Pose terkumpul
catsCollected|仲間の猫|Cats befriended|结识的猫咪|結識的貓咪|친구 고양이|Gatos amigos|Gatos amigos|Chats amis|Gefundene Katzen|Gatti amici|แมวที่เป็นเพื่อน|Kucing berteman
stagesCleared|クリアしたステージ|Stages cleared|已通关关卡|已通關關卡|완료한 스테이지|Niveles superados|Fases concluídas|Niveaux terminés|Geschaffte Level|Livelli completati|ด่านที่ผ่าน|Level selesai
byPose|ポーズ別|By pose|按姿势|按姿勢|자세별|Por pose|Por pose|Par pose|Nach Pose|Per posa|ตามท่า|Per pose
zoomHint|ピンチで拡大。拡大中は空白をドラッグして移動。|Pinch to zoom. Drag empty space to pan.|双指缩放，空白拖动|雙指縮放，空白拖動|핀치로 확대, 빈 곳 드래그|Pellizca para ampliar|Pince para ampliar|Pince pour zoomer|Zum Zoomen kneifen|Pizzica per zoomare|หุบนิ้วเพื่อซูม|Cubit untuk zoom
guidePlace|ピースをドラッグ、または選んで盤面をタップ。|Drag a piece, or select one and tap the board.|拖动拼块或点击棋盘|拖動拼塊或點擊棋盤|조각을 끌거나 보드를 탭|Arrastra o toca el tablero|Arraste ou toque no tabuleiro|Glisse ou touche le plateau|Ziehe oder tippe|Trascina o tocca|ลากหรือแตะกระดาน|Seret atau ketuk papan
remainingPieces|残り|Remaining|剩余|剩餘|남은 조각|Restantes|Restam|Restant|Übrig|Rimanenti|เหลือ|Tersisa
placeHint|点線の場所に、選んだピースを置こう。|Place the selected piece on the dashed outline.|把拼块放到虚线处|把拼塊放到虛線處|점선에 조각을 놓으세요|Coloca la pieza en el contorno|Coloque a peça no contorno|Place la pièce sur le tracé|Setze das Teil auf die Linie|Metti il pezzo sul tratteggio|วางชิ้นบนเส้นประ|Letakkan keping di garis
hintOccupied|ヒントの場所が埋まっています。ピースを外してみましょう。|That hint spot is taken. Try removing a piece.|提示位置已被占用|提示位置已被佔用|힌트 자리가 찼어요|Ese sitio está ocupado|Esse local está ocupado|Cette place est prise|Der Platz ist belegt|Quel posto è occupato|ที่นั้นถูกใช้แล้ว|Tempat itu terisi
cannotPlace|ここには置けません。枠の内側を探そう。|This piece cannot go here.|这里放不下|這裡放不下|여기에는 놓을 수 없어요|No cabe aquí|Não cabe aqui|Impossible ici|Passt hier nicht|Qui non entra|วางตรงนี้ไม่ได้|Tidak muat di sini
newCatFound|新しい猫を発見！|New cat discovered!|发现新猫咪！|發現新貓咪！|새 고양이 발견!|¡Nuevo gato!|Novo gato!|Nouveau chat !|Neue Katze!|Nuovo gatto!|พบแมวใหม่!|Kucing baru!
addedCollection|コレクションに追加！|Added to your collection!|已加入收藏！|已加入收藏！|컬렉션에 추가!|¡Añadido!|Adicionado!|Ajouté !|Hinzugefügt!|Aggiunto!|เพิ่มในคอลเลกชัน!|Ditambahkan!
puzzleComplete|パズル完成！|Puzzle complete!|拼图完成！|拼圖完成！|퍼즐 완성!|¡Puzle completado!|Quebra-cabeça pronto!|Puzzle terminé !|Puzzle gelöst!|Puzzle completato!|ปริศนาสำเร็จ!|Teka-teki selesai!
openBook|猫図鑑を見る|Open Cat Book|查看图鉴|查看圖鑑|도감 보기|Abrir guía|Abrir guia|Voir l’encyclopédie|Buch öffnen|Apri guida|เปิดสารานุกรม|Buka buku
chooseStage|ステージ選択|Choose a stage|选择关卡|選擇關卡|스테이지 선택|Elegir nivel|Escolher fase|Choisir un niveau|Level wählen|Scegli livello|เลือกด่าน|Pilih level
skipAnimation|演出をスキップ|Skip animation|跳过动画|跳過動畫|애니메이션 건너뛰기|Omitir animación|Pular animação|Passer l’animation|Animation überspringen|Salta animazione|ข้ามแอนิเมชัน|Lewati animasi
restartAsk|この盤面を最初からやり直しますか？|Restart this board?|重新开始这一盘？|重新開始這一盤？|이 판을 처음부터?|¿Reiniciar el tablero?|Reiniciar o tabuleiro?|Recommencer ?|Neu starten?|Ricomincia?|เริ่มใหม่?|Mulai ulang?
resetView|表示をリセット|Reset view|重置视图|重設畫面|화면 초기화|Restablecer vista|Redefinir vista|Réinitialiser|Ansicht zurücksetzen|Ripristina vista|คืนค่ามุมมอง|Setel ulang
expandTray|一覧を広げる|Expand tray|展开拼块|展開拼塊|목록 펼치기|Ampliar bandeja|Expandir bandeja|Déployer|Ablage öffnen|Espandi vassoio|ขยายถาด|Perluas baki
collapseTray|たたむ|Collapse|收起|收起|접기|Plegar|Recolher|Replier|Einklappen|Comprimi|ย่อ|Tutup
unusedOnly|未使用のみ|Unused only|仅未使用|僅未使用|미사용만|Solo sin usar|Só não usadas|Pièces restantes|Nur freie|Solo inutilizzati|เฉพาะที่ยังไม่ใช้|Hanya belum dipakai
sortBySize|大きい順|Largest first|从大到小|從大到小|큰 조각부터|Por tamaño|Maiores primeiro|Plus grand d’abord|Größte zuerst|Più grandi|ใหญ่สุดก่อน|Terbesar dahulu
rotateLeft|回転|Rotate|旋转|旋轉|회전|Girar|Girar|Tourner|Drehen|Ruota|หมุน|Putar
flipLR|左右反転|Flip L/R|左右翻转|左右翻轉|좌우 반전|Espejo H|Espelhar H|Miroir H|Spiegeln H|Rifletti H|พลิกซ้ายขวา|Balik kiri-kanan
flipUD|上下反転|Flip U/D|上下翻转|上下翻轉|상하 반전|Espejo V|Espelhar V|Miroir V|Spiegeln V|Rifletti V|พลิกบนล่าง|Balik atas-bawah
removePiece|取り外す|Remove|取下|取下|빼기|Quitar|Remover|Retirer|Entfernen|Rimuovi|นำออก|Lepas
restart|やり直し|Restart|重来|重來|다시 시작|Reiniciar|Recomeçar|Recommencer|Neustart|Ricomincia|เริ่มใหม่|Mulai ulang
reduceMotion|アニメーションを軽減|Reduce motion|减少动画|減少動畫|동작 줄이기|Reducir animaciones|Reduzir animações|Réduire les animations|Animationen reduzieren|Riduci animazioni|ลดการเคลื่อนไหว|Kurangi animasi
transferTitle|セーブデータの移行|Move saved progress|迁移存档|遷移存檔|세이브 이동|Transferir datos|Transferir dados|Transférer la sauvegarde|Spielstand übertragen|Trasferisci dati|ย้ายข้อมูล|Pindahkan data
exportData|データを書き出す|Export data|导出数据|匯出資料|내보내기|Exportar|Exportar|Exporter|Exportieren|Esporta|ส่งออก|Ekspor
importData|データを読み込む|Import data|导入数据|匯入資料|가져오기|Importar|Importar|Importer|Importieren|Importa|นำเข้า|Impor
imported|進捗を取り込みました。|Progress imported.|已导入进度|已匯入進度|진행을 가져왔어요|Progreso importado|Progresso importado|Progression importée|Fortschritt importiert|Progressi importati|นำเข้าความคืบหน้าแล้ว|Progres diimpor
importFailed|セーブデータを読み込めませんでした。|Could not import the save data.|无法读取存档|無法讀取存檔|세이브를 읽을 수 없어요|No se pudo importar|Não foi possível importar|Import impossible|Import fehlgeschlagen|Import non riuscito|นำเข้าไม่ได้|Gagal mengimpor
saveFailed|この端末では進捗を保存できません。|Progress could not be saved on this device.|无法保存进度|無法儲存進度|진행을 저장할 수 없어요|No se pudo guardar|Não foi possível salvar|Sauvegarde impossible|Speichern fehlgeschlagen|Salvataggio non riuscito|บันทึกไม่ได้|Gagal menyimpan
proC1|世界のねこ6種・30ステージ|6 world cats · 30 stages|6种世界猫・30关|6種世界貓・30關|세계 고양이 6종·30스테이지|6 gatos del mundo · 30 niveles|6 gatos do mundo · 30 fases|6 chats du monde · 30 niveaux|6 Weltkatzen · 30 Level|6 gatti del mondo · 30 livelli|แมวโลก 6 ชนิด · 30 ด่าน|6 kucing dunia · 30 level
proC2|大型ネコ科チャレンジ 12ステージ|12 big-cat challenge stages|12个大型猫科挑战|12個大型貓科挑戰|대형 고양이과 12스테이지|12 retos de grandes felinos|12 desafios de grandes felinos|12 défis de grands félins|12 Großkatzen-Level|12 sfide dei grandi felini|12 ด่านแมวใหญ่|12 level kucing besar
proC3|130種の図鑑をすべて解放|Unlock all 130 book entries|解锁全部130种图鉴|解鎖全部130種圖鑑|도감 130종 전체 해제|Las 130 fichas|Todas as 130 fichas|Les 130 fiches|Alle 130 Einträge|Tutte le 130 schede|ปลดล็อก 130 ชนิด|Buka semua 130 entri
proC4|上級ペントミノ 2面|2 advanced pentomino boards|2个高级五格骨牌|2個高級五格骨牌|고급 펜토미노 2면|2 tableros avanzados|2 tabuleiros avançados|2 plateaux avancés|2 Profi-Bretter|2 tavole avanzate|กระดานขั้นสูง 2 ชุด|2 papan lanjutan
proC5|広告なし・買い切り|No ads, one-time purchase|无广告·买断|無廣告·買斷|광고 없음·1회 구매|Sin anuncios, pago único|Sem anúncios, compra única|Sans pub, achat unique|Keine Werbung, einmalig|Senza pubblicità|ไม่มีโฆษณา จ่ายครั้งเดียว|Tanpa iklan, sekali bayar
proBought|プレミアムを解放しました。ありがとうございます！|Premium unlocked. Thank you!|已解锁高级版！|已解鎖高級版！|프리미엄 해제!|¡Premium activado!|Premium ativado!|Premium activé !|Premium freigeschaltet!|Premium sbloccato!|ปลดล็อกพรีเมียมแล้ว!|Premium terbuka!
proNeeded|プレミアムで解放されます|Unlocked with Premium|需要高级版|需要高級版|프리미엄에서 해제|Con Premium|Com Premium|Avec Premium|Mit Premium|Con Premium|ต้องมีพรีเมียม|Perlu Premium
seePro|プレミアムを見る|See Premium|查看高级版|查看高級版|프리미엄 보기|Ver Premium|Ver Premium|Voir Premium|Premium ansehen|Vedi Premium|ดูพรีเมียม|Lihat Premium
noHintLeft|ヒントを使い切りました|No hints left|提示已用完|提示已用完|힌트를 다 썼어요|Sin pistas|Sem dicas|Plus d’indices|Keine Tipps mehr|Niente indizi|ไม่มีคำใบ้แล้ว|Petunjuk habis
boardLabel|猫のパズル盤面。矢印で移動し、Enterで配置。|Cat puzzle board. Use arrows and Enter.|猫咪拼图盘面|貓咪拼圖盤面|고양이 퍼즐 보드|Tablero del puzle|Tabuleiro do quebra-cabeça|Plateau du puzzle|Puzzle-Brett|Tabellone|กระดานปริศนา|Papan teka-teki
trayLabel|ピース置き場|Piece tray|拼块区|拼塊區|조각 보관|Bandeja de piezas|Bandeja de peças|Pièces|Teileablage|Vassoio|ถาดชิ้นส่วน|Baki keping
puzzleDone|完成|Done|完成|完成|완성|Hecho|Pronto|Terminé|Fertig|Fatto|เสร็จ|Selesai
resetDone|記録をリセットしました。|Progress reset.|已重置记录|已重置紀錄|기록을 초기화했어요|Progreso reiniciado|Progresso redefinido|Progression réinitialisée|Fortschritt zurückgesetzt|Progressi azzerati|รีเซ็ตแล้ว|Progres direset
confirmReset|すべての記録をリセットしますか？|Reset all progress?|要重置全部记录吗？|要重置全部紀錄嗎？|모든 기록을 초기화할까요?|¿Borrar todo?|Apagar tudo?|Tout effacer ?|Alles löschen?|Azzerare tutto?|ล้างทั้งหมด?|Hapus semua?
welcomeTagline|パズルで猫に会おう！|Piece by piece, meet the cats!|用拼图遇见猫咪！|用拼圖遇見貓咪！|퍼즐로 고양이를 만나요!|¡Conoce gatos con puzles!|Conheça gatos com puzzles!|Rencontre les chats !|Triff die Katzen!|Incontra i gatti!|พบแมวด้วยปริศนา!|Temui kucing!
catsAndPoses|14種の猫と5つのポーズ|14 cats · 5 poses|14种猫・5种姿势|14種貓・5種姿勢|14종 고양이·5가지 자세|14 gatos · 5 poses|14 gatos · 5 poses|14 chats · 5 poses|14 Katzen · 5 Posen|14 gatti · 5 pose|แมว 14 ชนิด · 5 ท่า|14 kucing · 5 pose
playHero|ミケであそぶ|Play Calico|和三花猫玩|和三花貓玩|삼색이로 플레이|Jugar con tricolor|Jogar com tricolor|Jouer la tricolore|Mit der Glückskatze|Gioca con la tricolore|เล่นกับแมวสามสี|Main kucing belang
catalogHint|クリアした猫が図鑑に載ります|Cleared cats join the book|通关的猫会进图鉴|通關的貓會進圖鑑|완료한 고양이가 도감에|Los gatos superados entran|Gatos concluídos entram|Les chats terminés entrent|Geschaffte Katzen kommen ins Buch|I gatti completati entrano|แมวที่ผ่านจะเข้าสารานุกรม|Kucing selesai masuk buku
dailyDesc|今日のパズルに挑戦|Try today’s puzzle|挑战今日拼图|挑戰今日拼圖|오늘의 퍼즐|El puzle de hoy|O quebra-cabeça de hoje|Le puzzle du jour|Das Rätsel von heute|Il puzzle di oggi|ปริศนาวันนี้|Teka-teki hari ini
dailyPlay|今日のパズルを遊ぶ|Play today’s puzzle|玩今日拼图|玩今日拼圖|오늘의 퍼즐 하기|Jugar el de hoy|Jogar o de hoje|Jouer celui du jour|Heute spielen|Gioca quello di oggi|เล่นของวันนี้|Main yang hari ini
proTaglineCats|すべての猫と図鑑、上級パズルを解放|Every cat, the whole book, and expert puzzles|解锁全部猫与图鉴|解鎖全部貓與圖鑑|모든 고양이와 도감|Todos los gatos y el libro|Todos os gatos e o livro|Tous les chats et le livre|Alle Katzen und das Buch|Tutti i gatti e il libro|แมวทั้งหมดและสารานุกรม|Semua kucing dan buku
rule1|ピースをドラッグするか、選んで盤面をタップして置きます。|Drag a piece, or select it and tap the board.|拖动拼块或选中后点击盘面|拖動拼塊或選取後點擊盤面|조각을 끌거나 선택해 보드를 탭|Arrastra o toca el tablero|Arraste ou toque no tabuleiro|Glisse ou touche le plateau|Ziehe oder tippe|Trascina o tocca|ลากหรือแตะกระดาน|Seret atau ketuk papan
rule2|回転・左右反転・上下反転でピースを合わせます。|Turn and mirror pieces to fit.|用旋转和翻转调整拼块|用旋轉和翻轉調整拼塊|회전·반전으로 맞춰요|Gira y refleja las piezas|Gire e espelhe as peças|Tourne et retourne les pièces|Drehen und spiegeln|Ruota e rifletti|หมุนและพลิกชิ้น|Putar dan balik keping
rule3|緑の点線が出たら、マグネットのように吸着します。|A green dotted outline means the piece will snap there.|出现绿色虚线即会吸附|出現綠色虛線即會吸附|초록 점선에 자동으로 붙어요|El contorno verde imanta la pieza|O contorno verde encaixa a peça|Le tracé vert aimante la pièce|Grüne Linie rastet ein|Il tratteggio verde aggancia|เส้นประเขียวจะดูดเข้าที่|Garis hijau menempel
rule4|ピンチで拡大、空白をドラッグで移動。－/＋/リセットも使えます。|Pinch to zoom, drag empty space to pan; −/+/reset too.|双指缩放，拖动空白移动|雙指縮放，拖動空白移動|핀치 확대, 빈 곳 드래그|Pellizca y arrastra|Pince e arraste|Pince et déplace|Kneifen und ziehen|Pizzica e trascina|หุบนิ้วและลาก|Cubit dan seret
rule5|ヒントは1ステージ3回、取り消しで1手もどせます。|Three hints per stage; undo one move at a time.|每关提示3次，可撤销|每關提示3次，可復原|스테이지당 힌트 3회|Tres pistas por nivel|Três dicas por fase|Trois indices par niveau|Drei Tipps pro Level|Tre indizi per livello|คำใบ้ 3 ครั้งต่อด่าน|Tiga petunjuk per level
rule6|猫を完成させると図鑑とコレクションに追加されます。|Finishing a cat adds it to the book and collection.|完成猫咪会加入图鉴|完成貓咪會加入圖鑑|완성하면 도감에 추가|Al terminar entra en la guía|Ao terminar entra no guia|Terminer l’ajoute au livre|Fertig = im Buch|Completato = nel libro|เสร็จแล้วเข้าสารานุกรม|Selesai masuk buku
source|出典|Source|来源|來源|출처|Fuente|Fonte|Source|Quelle|Fonte|ที่มา|Sumber
notYet|まだ|Not yet|未|未|아직|Aún no|Ainda não|Pas encore|Noch nicht|Non ancora|ยังไม่|Belum
quizStart|クイズをはじめる|Start the quiz|开始问答|開始問答|퀴즈 시작|Empezar|Começar|Commencer|Quiz starten|Inizia|เริ่มแบบทดสอบ|Mulai kuis
proLocked|プレミアムで遊べます|Playable with Premium|高级版可玩|高級版可玩|프리미엄에서 가능|Con Premium|Com Premium|Avec Premium|Mit Premium|Con Premium|ต้องมีพรีเมียม|Perlu Premium
proUnlockNote|プレミアム（¥300・買い切り）で解放されます。|Unlocked with Premium (¥300, one-time).|高级版（¥300·买断）解锁|高級版（¥300·買斷）解鎖|프리미엄(¥300)에서 해제|Se abre con Premium (¥300)|Libera com Premium (¥300)|Débloqué avec Premium (¥300)|Mit Premium (¥300)|Con Premium (¥300)|ปลดล็อกด้วยพรีเมียม (¥300)|Terbuka dengan Premium (¥300)
freeTierCats|無料でも基本の8種の猫、日替わり、ペントミノ、クイズが遊べます。|The free game includes 8 cats, the daily puzzle, pentomino and the quiz.|免费可玩8种猫、每日挑战、五格骨牌和问答|免費可玩8種貓、每日挑戰、五格骨牌和問答|무료로 기본 8종, 오늘의 퍼즐, 펜토미노, 퀴즈를 즐길 수 있어요|Gratis: 8 gatos, reto diario, pentominós y quiz|Grátis: 8 gatos, desafio diário, pentaminós e quiz|Gratuit : 8 chats, défi du jour, pentaminos et quiz|Gratis: 8 Katzen, Tagesrätsel, Pentomino und Quiz|Gratis: 8 gatti, sfida del giorno, pentamini e quiz|ฟรี: แมว 8 ชนิด ปริศนาวันนี้ เพนโตมิโน และแบบทดสอบ|Gratis: 8 kucing, teka-teki harian, pentomino, kuis
settingsSub|言語・文字・サウンド|Language, text, sound|语言·文字·声音|語言·文字·聲音|언어·글자·소리|Idioma, texto, sonido|Idioma, texto, som|Langue, texte, son|Sprache, Text, Ton|Lingua, testo, audio|ภาษา ตัวอักษร เสียง|Bahasa, teks, suara
bookSub|130種の猫|130 cats|130种猫咪|130種貓咪|130종 고양이|130 gatos|130 gatos|130 chats|130 Katzen|130 gatti|แมว 130 ชนิด|130 kucing
`.trim();

const EXTRA = {};
for (const row of EXTRA_ROWS.split('\n')) {
  const [key, ...values] = row.split('|');
  EXTRA[key.trim()] = values.map((v) => v.trim());
}

export function languageIndex(code) {
  const i = LANGUAGES.indexOf(code);
  return i >= 0 ? i : 0;
}

export function translate(langIndex, key) {
  const lang = LANGUAGES[langIndex] || FALLBACK;
  const table = LOCALES[lang] || LOCALES[FALLBACK];
  if (table && typeof table[key] === 'string') return table[key];
  const extra = EXTRA[key];
  if (extra) return extra[langIndex] || extra[1] || key;
  return key;
}
