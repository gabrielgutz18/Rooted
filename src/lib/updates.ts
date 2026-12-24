// The update notices shown in Menu → Updates, newest first. To announce something new,
// add an entry at the top with a new `id`: it opens by itself, once, the next time each member
// opens the app or signs in (src/App.tsx), and shows as "New" in the menu until it's been read.
// Screenshots live in src/assets/updates/ (most come from the e2e tests' screenshots).
// An update about something the admin hasn't released yet goes in WAITING instead, with the
// release it waits for: nobody sees it (and it doesn't open by itself) until that's released.
// One section of an update can wait for a release too (its `needs`); the rest shows without it.

import type { Lang } from './i18n';
import type { Release } from './releases';
import lampNewFlame from '../assets/updates/lamp-new-flame.png';
import lampStoked from '../assets/updates/lamp-stoked.png';
import leavesFalling from '../assets/updates/leaves-falling.png';
import friendLamp from '../assets/updates/friend-lamp.png';
import landOak from '../assets/updates/land-oak.png';
import landSakura from '../assets/updates/land-sakura.png';
import landMaple from '../assets/updates/land-maple.png';
import landApple from '../assets/updates/land-apple.png';
import landBirch from '../assets/updates/land-birch.png';
import landWillow from '../assets/updates/land-willow.png';
import landPine from '../assets/updates/land-pine.png';
import landJacaranda from '../assets/updates/land-jacaranda.png';
import landEucalyptus from '../assets/updates/land-eucalyptus.png';
import landSocotra from '../assets/updates/land-socotra.png';
import landPoinciana from '../assets/updates/land-poinciana.png';
import landGoldenshower from '../assets/updates/land-goldenshower.png';
import landMagnolia from '../assets/updates/land-magnolia.png';
import landSpruce from '../assets/updates/land-spruce.png';
import landSilktree from '../assets/updates/land-silktree.png';
import landBaobab from '../assets/updates/land-baobab.png';
import landGinkgo from '../assets/updates/land-ginkgo.png';
import landTrumpet from '../assets/updates/land-trumpet.png';
import landMonkeypuzzle from '../assets/updates/land-monkeypuzzle.png';
import flame001 from '../assets/updates/flame-001.png';
import flame010 from '../assets/updates/flame-010.png';
import flame020 from '../assets/updates/flame-020.png';
import flame030 from '../assets/updates/flame-030.png';
import flame050 from '../assets/updates/flame-050.png';
import flame100 from '../assets/updates/flame-100.png';
import flame200 from '../assets/updates/flame-200.png';
import lampPostMine from '../assets/updates/lamp-post-mine.png';
import lampPostFriend from '../assets/updates/lamp-post-friend.png';
import lampPostNight from '../assets/updates/lamp-post-night.png';
import streakCardHidden from '../assets/updates/streak-card-hidden.png';
import profileIcons from '../assets/updates/profile-icons.png';
import pinnedNote from '../assets/updates/pinned-note.png';
import jesusVisit from '../assets/updates/jesus-visit.png';
import jesusTouchClose from '../assets/updates/jesus-touch-close.png';
import jesusSeedClose from '../assets/updates/jesus-seed-close.png';
import jesusPalmClose from '../assets/updates/jesus-palm-close.png';
import jesusNote3x from '../assets/updates/jesus-note-3x.png';
import landCoconut from '../assets/updates/land-coconut.png';
import noteFolders from '../assets/updates/note-folders.png';
import folderOpen from '../assets/updates/folder-open.png';
import willowYoung from '../assets/updates/willow-young.png';
import willowAncient from '../assets/updates/willow-ancient.png';
import androidApp from '../assets/updates/android-app.png';
import iphoneSave from '../assets/updates/iphone-save.png';
import dragNotes from '../assets/updates/drag-notes.png';
import wateringPour from '../assets/updates/watering-pour.png';
import wateringHealthy from '../assets/updates/watering-healthy.png';
import watering5 from '../assets/updates/watering-5.png';
import notificationsSwitch from '../assets/updates/notifications-switch.png';
import folderIcons from '../assets/updates/folder-icons.png';
import landBombax from '../assets/updates/land-bombax.png';
import xmasEvent from '../assets/updates/xmas-event.png';
import xmasDecorations from '../assets/updates/xmas-decorations.png';
import xmasCovers from '../assets/updates/xmas-covers.png';
import starlightTree from '../assets/updates/starlight-tree.png';
import starlightSky from '../assets/updates/starlight-sky.png';
import starlightNote from '../assets/updates/starlight-note.png';
import xmasNightSticks from '../assets/updates/xmas-night-sticks.png';
import xmasNightStar from '../assets/updates/xmas-night-star.png';
import xmasNightLanterns from '../assets/updates/xmas-night-lanterns.png';
import exportPdf from '../assets/updates/export-pdf.png';
import churchFriends from '../assets/updates/church-friends.png';
import newCovers from '../assets/updates/new-covers.png';
import bibleFind from '../assets/updates/bible-find.png';
import biblePick from '../assets/updates/bible-pick.png';
import bibleNote from '../assets/updates/bible-note.png';

type Text = Record<Lang, string>;

export interface UpdatePicture {
  src: string;
  alt: Text;
  /** A short label under a small picture in a row (e.g. "10 days"). */
  label?: Text;
}

export interface UpdateSection {
  /** shown only while this is released (src/lib/releases.ts) */
  needs?: Release;
  heading: Text;
  text: Text;
  pictures?: UpdatePicture[];
  /** Small pictures side by side instead of one big one each. */
  row?: boolean;
}

export interface Update {
  id: string;
  date: string; // YYYY-MM-DD
  /** only in WAITING: shown once the admin has released this (src/lib/releases.ts) */
  needs?: Release;
  /** no longer shown once the admin has released this ('christmas_ended': the Christmas event is over) */
  until?: Release;
  title: Text;
  intro: Text;
  sections: UpdateSection[];
}

const days = (n: number): Text => ({ en: `${n} ${n === 1 ? 'day' : 'days'}`, tl: `${n} araw` });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export const UPDATES: Update[] = [
  {
    id: '2026-12-24-willow',
    date: '2026-12-24',
    title: { en: 'The willow has a new look', tl: 'May bagong anyo ang willow' },
    intro: {
      en: 'The willow now grows like a real weeping willow: a tall, round crown, with long plumes of leaves that hang and sway in the wind.',
      tl: 'Tumutubo na ang willow na parang tunay na weeping willow: mataas at bilugan ang tuktok, na may mahahabang kumpol ng dahong nakalaylay at umiindayog sa hangin.',
    },
    sections: [
      {
        heading: { en: 'Full of leaves while it’s young', tl: 'Madahon na kahit bata pa' },
        text: {
          en: 'A young willow used to be mostly bare branches. Now leaves cover it from the start, and its strands grow longer as you write, until they almost touch the grass.',
          tl: 'Dati, halos puro sanga lang ang batang willow. Ngayon, madahon na ito sa simula pa lang, at humahaba ang mga hibla nito habang nagsusulat ka, hanggang halos sumayad na sa damo.',
        },
        row: true,
        pictures: [
          {
            src: willowYoung,
            label: { en: 'Young Tree', tl: 'Lumalagong Puno' },
            alt: { en: 'A young willow with a round crown full of hanging leaves', tl: 'Isang batang willow na may bilugang tuktok na puno ng nakalaylay na dahon' },
          },
          {
            src: willowAncient,
            label: { en: 'Ancient Tree', tl: 'Matandang Puno' },
            alt: { en: 'An ancient willow whose strands of leaves almost reach the grass', tl: 'Isang matandang willow na halos sumasayad sa damo ang mga hibla ng dahon' },
          },
        ],
      },
      {
        heading: { en: 'Already growing a willow?', tl: 'Willow na ba ang puno mo?' },
        text: {
          en: 'You don’t need to do anything. Your tree has the new look already, with the same growth and decorations. To grow a willow, go to Menu → Choose tree.',
          tl: 'Wala kang kailangang gawin. Nasa puno mo na ang bagong anyo, at pareho pa rin ang paglago at mga dekorasyon nito. Para magpalago ng willow, pumunta sa Menu → Pumili ng puno.',
        },
      },
    ],
  },
  {
    id: '2026-12-23-downloads',
    date: '2026-12-23',
    title: { en: 'Download Rooted', tl: 'I-download ang Rooted' },
    intro: {
      en: 'Rooted is now an Android app too, and every way to get it is in one place: Menu → Downloads. It’s the same Rooted everywhere, with the same account, tree and notes.',
      tl: 'Android app na rin ang Rooted, at nasa iisang lugar na ang lahat ng paraan para makuha ito: Menu → Mga download. Ito pa rin ang Rooted saanman, na may parehong account, puno at mga tala.',
    },
    sections: [
      {
        heading: { en: 'On an Android phone', tl: 'Sa Android phone' },
        text: {
          en: 'Choose Android (APK) to download the app. Your phone may ask you to allow the install, because the file isn’t from the Play Store. Already installed Rooted from your browser? Then you don’t need this one: with both, you get two Rooted icons.',
          tl: 'Piliin ang Android (APK) para i-download ang app. Maaaring hingin ng phone mo na payagan ang pag-install, dahil hindi galing sa Play Store ang file. Na-install mo na ang Rooted mula sa browser? Hindi mo na kailangan ito: kapag pareho, dalawang icon ng Rooted ang lalabas.',
        },
        pictures: [
          {
            src: androidApp,
            alt: {
              en: 'The Rooted for Android window on a phone, with two ways: from the browser, or as an APK file',
              tl: 'Ang window na Rooted para sa Android sa isang phone, na may dalawang paraan: mula sa browser, o bilang APK file',
            },
          },
        ],
      },
      {
        heading: { en: 'On a Windows computer', tl: 'Sa Windows computer' },
        text: {
          en: 'Choose Windows, in Edge or Chrome. Rooted then opens in its own window from your Start menu.',
          tl: 'Piliin ang Windows, sa Edge o Chrome. Bubukas na ang Rooted sa sarili nitong window mula sa iyong Start menu.',
        },
      },
      {
        heading: { en: 'Save it on your iPhone or iPad', tl: 'I-save sa iyong iPhone o iPad' },
        text: {
          en: 'Choose Web-based to see how to save Rooted to your Home Screen, step by step.',
          tl: 'Piliin ang Web-based para makita ang bawat hakbang sa pag-save ng Rooted sa iyong Home Screen.',
        },
        pictures: [
          {
            src: iphoneSave,
            alt: {
              en: 'The four steps on an iPhone: open Safari, tap Share, tap Add to Home Screen, then open Rooted',
              tl: 'Ang apat na hakbang sa iPhone: buksan ang Safari, i-tap ang Share, i-tap ang Add to Home Screen, saka buksan ang Rooted',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-23-drag-notes',
    date: '2026-12-23',
    title: { en: 'Move many notes at once', tl: 'Maglipat ng maraming tala nang sabay-sabay' },
    intro: {
      en: 'On a computer, My notes now works like your files: pick as many notes as you like and drag them into a folder together.',
      tl: 'Sa computer, parang mga file mo na ang Aking mga tala: pumili ng kahit ilang tala at i-drag ang mga ito nang sabay-sabay sa isang folder.',
    },
    sections: [
      {
        heading: { en: 'Pick them, then drag', tl: 'Piliin, saka i-drag' },
        text: {
          en: 'Click a note to pick it. Hold Ctrl (⌘ on a Mac) and click to add more, hold Shift to pick all the notes in between, or draw a box around them from an empty spot. Then drag any of them: they turn into little paper files that you drop onto a folder. There’s no need to hold the mouse still first anymore. You need at least one folder for this.',
          tl: 'I-click ang isang tala para piliin ito. Pindutin ang Ctrl (⌘ sa Mac) habang nagki-click para magdagdag, ang Shift para piliin ang lahat ng tala sa pagitan, o gumuhit ng kahon sa paligid ng mga ito mula sa bakanteng lugar. Saka i-drag ang alinman sa mga ito: magiging maliliit na papel ang mga ito na ibabagsak mo sa isang folder. Hindi mo na kailangang pindutin muna nang matagal ang mouse. Kailangan mo ng kahit isang folder para dito.',
        },
        pictures: [
          {
            src: dragNotes,
            alt: {
              en: 'Three picked notes being dragged as a little pile of papers with the number 3 onto a lavender Prayer folder',
              tl: 'Tatlong napiling tala na dina-drag bilang maliit na patong ng papel na may numerong 3 papunta sa lavender na folder na Prayer',
            },
          },
        ],
      },
      {
        heading: { en: 'On a phone', tl: 'Sa phone' },
        text: {
          en: 'It works as before: hold a note until it lifts, then drag it onto a folder.',
          tl: 'Gaya pa rin ng dati: pindutin nang matagal ang isang tala hanggang umangat ito, saka i-drag ito sa isang folder.',
        },
      },
    ],
  },
  {
    id: '2026-12-15-maintenance',
    date: '2026-12-15',
    title: { en: 'Database maintenance on December 15', tl: 'Maintenance ng database sa Disyembre 15' },
    intro: {
      en: 'Rooted’s database is getting maintenance on Tuesday, December 15, from 10:15 to 11:15 PM, Philippine time. Thank you for your patience!',
      tl: 'Magkakaroon ng maintenance ang database ng Rooted sa Martes, Disyembre 15, mula 10:15 hanggang 11:15 ng gabi, oras sa Pilipinas. Salamat po sa inyong pasensya!',
    },
    sections: [
      {
        heading: { en: 'During that hour', tl: 'Sa oras na iyon' },
        text: {
          en: 'Rooted may not open, sign in or save your notes. A note that can’t be saved isn’t lost: Rooted keeps it on your device to send later, or leaves it in the box for you to save again once the maintenance is over.',
          tl: 'Maaaring hindi magbukas ang Rooted, hindi maka-sign in, o hindi ma-save ang inyong mga tala. Hindi mawawala ang talang hindi na-save: itatago ito ng Rooted sa inyong device para maipadala mamaya, o iiwan sa kahon para i-save ninyo ulit pagkatapos ng maintenance.',
        },
      },
    ],
  },
  {
    id: '2026-12-15-recovery-key',
    date: '2026-12-15',
    title: { en: 'Keep your recovery key safe', tl: 'Ingatan ang iyong recovery key' },
    intro: {
      en: 'Your recovery key is how you get back into your notes if you ever forget your password. If you’ve already saved it somewhere safe, you don’t need to do anything.',
      tl: 'Ang iyong recovery key ang paraan para mabuksan muli ang iyong mga tala kapag nakalimutan mo ang iyong password. Kung naitago mo na ito sa ligtas na lugar, wala ka nang kailangang gawin.',
    },
    sections: [
      {
        heading: { en: 'Haven’t saved it? Make a new one', tl: 'Hindi pa naitatago? Gumawa ng bago' },
        text: {
          en: 'Open Menu → More → Recovery key (it shows once your notes are unlocked on this device). Enter the password you sign in with now, and press Make new key. Your old key stops working, so the new one is the one to keep. If the admin reset your password and the new one isn’t accepted, try your old password.',
          tl: 'Buksan ang Menu → Iba pa → Recovery key (lalabas ito kapag nakabukas ang iyong mga tala sa device na ito). Ilagay ang password na ginagamit mo ngayon sa pag-sign in, at pindutin ang Gumawa ng bagong key. Hindi na gagana ang luma, kaya ang bago ang itago mo. Kung ni-reset ng admin ang password mo at hindi tinatanggap ang bago, subukan ang luma mong password.',
        },
      },
      {
        heading: { en: 'Save it where you can find it', tl: 'Itago ito kung saan mo ito mahahanap' },
        text: {
          en: 'Press Copy and keep it in a password manager, or write it on paper. Then press I’ve saved it. A locked copy of your new key is also kept on the server, so the admin can send it back if you ever lose it. Keys made before this update may not have one, so a new key is the surest way.',
          tl: 'Pindutin ang Kopyahin at itago ito sa isang password manager, o isulat sa papel. Pagkatapos, pindutin ang Naitago ko na. May naka-lock na kopya rin ng bagong key sa server, kaya maipapadala ito ulit sa iyo ng admin kapag nawala mo. Maaaring walang ganitong kopya ang mga key na ginawa bago ang update na ito, kaya pinakasigurado ang gumawa ng bago.',
        },
      },
    ],
  },
  {
    id: '2026-12-08-bible',
    date: '2026-12-08',
    title: { en: 'The Bible is now in Rooted', tl: 'Nasa Rooted na ang Bibliya' },
    intro: {
      en: 'Read the Bible in English or Tagalog, pick a verse you want to study, and put it in your note with one tap.',
      tl: 'Basahin ang Bibliya sa English o Tagalog, piliin ang talatang gusto mong pag-aralan, at ilagay ito sa iyong tala sa isang pindot.',
    },
    sections: [
      {
        heading: { en: 'Where to find it', tl: 'Saan ito makikita' },
        text: {
          en: 'Go to My tree and scroll down to Today’s note. Press the Bible button at the top, by the date.',
          tl: 'Pumunta sa Aking puno at mag-scroll pababa sa Tala ngayong araw. Pindutin ang button na Bibliya sa itaas, malapit sa petsa.',
        },
        pictures: [
          {
            src: bibleFind,
            alt: {
              en: 'Today’s note, with a red ring around the Bible button at the top, by the date: a little brown Bible with a gold cross',
              tl: 'Ang Tala ngayong araw, may pulang bilog sa paligid ng button na Bibliya sa itaas, malapit sa petsa: isang maliit na kayumangging Bibliya na may gintong krus',
            },
          },
        ],
      },
      {
        heading: { en: 'Pick a verse', tl: 'Pumili ng talata' },
        text: {
          en: 'Choose a book and chapter, or type a verse like John 3:16 and press Go. Tap a verse to pick it, and tap the next one to add it too, up to 10 in a row. Press English or Tagalog to read the same verse in the other language. Then press + Note.',
          tl: 'Pumili ng aklat at kabanata, o i-type ang talata gaya ng Juan 3:16 at pindutin ang Hanapin. Pindutin ang isang talata para piliin ito, at ang kasunod para isama rin, hanggang 10 na magkakasunod. Pindutin ang English o Tagalog para basahin ang parehong talata sa kabilang wika. Pagkatapos, pindutin ang + Tala.',
        },
        pictures: [
          {
            src: biblePick,
            alt: {
              en: 'The Bible open at John 3 in English, with verse 16 picked in green and a red ring around the + Note button below',
              tl: 'Ang Bibliya na nakabukas sa Juan 3 sa English, napili ang talata 16 na kulay berde, at may pulang bilog sa paligid ng button na + Note sa ibaba',
            },
          },
        ],
      },
      {
        heading: { en: 'Write what it says to you', tl: 'Isulat ang sinasabi nito sa iyo' },
        text: {
          en: 'The verse goes into your note, with room to write under it. Your tree grows from your own words, so write what you learned, then press Save note.',
          tl: 'Mapupunta ang talata sa iyong tala, at may lugar para magsulat sa ilalim nito. Lumalago ang iyong puno sa sarili mong mga salita, kaya isulat ang natutunan mo, saka pindutin ang I-save ang tala.',
        },
        pictures: [
          {
            src: bibleNote,
            alt: {
              en: 'Today’s note with John 3:16 in it, and under the verse a few lines about what it means',
              tl: 'Ang Tala ngayong araw na may Juan 3:16, at sa ilalim ng talata ang ilang linya tungkol sa kahulugan nito',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-08-church',
    date: '2026-12-08',
    title: { en: 'Put your church on your profile', tl: 'Ilagay ang iyong simbahan sa iyong profile' },
    intro: {
      en: 'Let your friends know which church you go to, like “Christ-Centered Church”.',
      tl: 'Ipaalam sa iyong mga kaibigan kung saang simbahan ka dumadalo, gaya ng “Christ-Centered Church”.',
    },
    sections: [
      {
        heading: { en: 'Your church, beside your name', tl: 'Ang iyong simbahan, kasama ng iyong pangalan' },
        text: {
          en: 'Friends see it with a little church in three places: in their Friends list, on your card (hover over you, or hold a finger on you on a phone), and at the top of your profile. Go to Menu → My profile → Your church, type it in and press Save church. It’s up to you: leave it empty and nothing shows.',
          tl: 'Makikita ito ng mga kaibigan, may kasamang maliit na simbahan, sa tatlong lugar: sa listahan nila ng Mga Kaibigan, sa iyong card (itapat ang mouse sa iyo, o idiin ang daliri sa iyo sa telepono), at sa itaas ng iyong profile. Pumunta sa Menu → Aking profile → Iyong simbahan, i-type ito at pindutin ang I-save ang simbahan. Nasa iyo ito: iwanang walang laman at walang lalabas.',
        },
        pictures: [
          {
            src: churchFriends,
            alt: {
              en: 'Three friends in the Friends list, each with a church under their name, and Joy’s card open beside them with Christ-Centered Church on it',
              tl: 'Tatlong kaibigan sa listahan ng Mga Kaibigan, bawat isa may simbahan sa ilalim ng pangalan, at sa tabi nila ang bukas na card ni Joy na may nakasulat na Christ-Centered Church',
            },
          },
        ],
      },
      {
        needs: 'starlight',
        heading: { en: 'Starlight is here to stay', tl: 'Mananatili ang Liwanag ng Bituin' },
        text: {
          en: 'Starlight won’t end with Christmas. After December 26 the big star will keep coming over your tree, every 70 minutes for 10 minutes, and the notes you write while it shines will still grow your tree 1.5×.',
          tl: 'Hindi matatapos kasabay ng Pasko ang Liwanag ng Bituin. Pagkatapos ng Disyembre 26, patuloy na darating ang malaking bituin sa iyong puno, tuwing 70 minuto nang 10 minuto, at lalago pa rin nang 1.5× ang iyong puno sa mga talang isusulat mo habang nagniningning ito.',
        },
      },
      {
        needs: 'christmas_event',
        heading: { en: 'Two new legendary covers', tl: 'Dalawang bagong maalamat na cover' },
        text: {
          en: 'The northern lights over a frozen lake, and a Holy Bible that opens and turns its pages. Win them both in the Christmas event with a second round: log in on 14 days and write 2 Sunday Service notes before the event ends. Already have 7 days and 1 Sunday Service note, for David and Goliath and Jesus? They count, so just do it once more: 7 more days and 1 more Sunday.',
          tl: 'Ang northern lights sa ibabaw ng nagyeyelong lawa, at isang Banal na Bibliya na bumubukas at binubuklat ang mga pahina nito. Mapapanalunan ang dalawang ito sa Pamaskong event sa ikalawang round: mag-log in sa 14 araw at sumulat ng 2 tala ng Sunday Service bago matapos ang event. Mayroon ka na bang 7 araw at 1 tala ng Sunday Service, para kay David at Goliath at kay Hesus? Bilang na ang mga iyon, kaya ulitin mo lang nang isa pa: 7 araw pa at 1 Linggo pa.',
        },
        pictures: [
          {
            src: newCovers,
            alt: {
              en: 'Two friends in the Friends list: one with the green northern lights over a frozen lake behind their name, the other with an open Bible shining in the snowy grass',
              tl: 'Dalawang kaibigan sa listahan ng Mga Kaibigan: ang isa may berdeng northern lights sa ibabaw ng nagyeyelong lawa sa likod ng pangalan, ang isa naman may bukas na Bibliyang nagniningning sa maniyebeng damuhan',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-05-export-pdf',
    date: '2026-12-05',
    title: { en: 'Save your notes as a PDF', tl: 'I-save ang iyong mga tala bilang PDF' },
    intro: {
      en: 'Keep your notes, print them, or share them with someone you trust: export the ones you choose as a clean, simple PDF.',
      tl: 'Itago ang iyong mga tala, i-print ang mga ito, o ibahagi sa taong pinagkakatiwalaan mo: i-export ang mga pipiliin mo bilang malinis at simpleng PDF.',
    },
    sections: [
      {
        heading: { en: 'Choose the notes', tl: 'Piliin ang mga tala' },
        text: {
          en: 'Press Export under a note to save just that one, or Export PDF at the top of My notes to choose several: search them, tick the ones you want, or Select all. The preview shows every page as it will be saved, black on white: each note with its date and tags, oldest first.',
          tl: 'Pindutin ang I-export sa ilalim ng isang tala para iyon lang ang i-save, o ang I-export bilang PDF sa itaas ng Aking mga tala para pumili ng ilan: hanapin ang mga ito, lagyan ng tsek ang mga gusto mo, o Piliin lahat. Ipinapakita ng preview ang bawat pahina gaya ng pagkaka-save nito, itim sa puti: bawat tala kasama ang petsa at mga tag nito, mula sa pinakaluma.',
        },
        pictures: [
          {
            src: exportPdf,
            alt: {
              en: 'The Export notes window: two of three notes ticked, Salvation and Sunday service, and beside them a preview of the one-page PDF with both notes, under Print and Download PDF buttons',
              tl: 'Ang window ng pag-export ng mga tala: may tsek ang dalawa sa tatlong tala, Salvation at Sunday service, at sa tabi nito ang preview ng isang-pahinang PDF na may parehong tala, sa ilalim ng mga button na I-print at I-download ang PDF',
            },
          },
        ],
      },
      {
        heading: { en: 'Made on your device', tl: 'Ginagawa sa iyong device' },
        text: {
          en: 'Download PDF saves the file, and Print sends the same pages to your printer. The PDF is made right in your browser, so your private notes are never sent anywhere to make it.',
          tl: 'Sine-save ng I-download ang PDF ang file, at ipinapadala ng I-print ang parehong mga pahina sa iyong printer. Ginagawa ang PDF mismo sa iyong browser, kaya hindi ipinapadala kahit saan ang iyong mga pribadong tala para gawin ito.',
        },
      },
    ],
  },
  {
    id: '2026-11-24-bombax',
    date: '2026-11-24',
    title: { en: 'A new tree: the bombax', tl: 'Bagong puno: ang malabulak' },
    intro: {
      en: 'The bombax, or red silk cotton tree, now grows in Rooted. In its season it drops its leaves and covers its bare branches in big red flowers.',
      tl: 'Tumutubo na sa Rooted ang malabulak (bombax). Sa kapanahunan nito, nalalagas ang mga dahon nito at napupuno ng malalaking pulang bulaklak ang mga hubad na sanga.',
    },
    sections: [
      {
        heading: { en: 'Red flowers over the rice fields of Vietnam', tl: 'Mga pulang bulaklak sa ibabaw ng palayan ng Vietnam' },
        text: {
          en: 'Its pale trunk forks into crooked, spreading branches, and every flower has a yellow heart. The flowers fall whole and lie red on the grass. It grows in Vietnam, among rice paddies and limestone peaks, where a farmer leads a water buffalo. Choose it from the menu (Choose tree) — your growth stays the same.',
          tl: 'Nagsasanga ang maputla nitong katawan sa mga baluktot at nakabukang sanga, at may dilaw na puso ang bawat bulaklak. Buo kung malaglag ang mga bulaklak at nakahiga itong pula sa damuhan. Tumutubo ito sa Vietnam, sa gitna ng mga palayan at mga bundok na batong-apog, kung saan may magsasakang umaakay sa kalabaw. Piliin ito sa menu (Pumili ng puno) — mananatili ang iyong paglago.',
        },
        pictures: [
          {
            src: landBombax,
            alt: {
              en: 'A grown bombax covered in red flowers at noon, with rice paddies, limestone peaks and a farmer leading a water buffalo',
              tl: 'Isang malaking malabulak na puno ng pulang bulaklak sa tanghali, may mga palayan, mga bundok na batong-apog at magsasakang umaakay sa kalabaw',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-11-24-note-folders',
    date: '2026-11-24',
    title: { en: 'Folders for your notes', tl: 'Mga folder para sa iyong mga tala' },
    intro: {
      en: 'My notes is now a little desktop. Make pixel folders, give each one a name, a color and a little icon, and keep related notes together: your evangelism notes in “Evangelism”, your prayers in “Prayer”.',
      tl: 'Isa nang maliit na desktop ang Aking mga tala. Gumawa ng mga pixel na folder, bigyan ang bawat isa ng pangalan, kulay at maliit na icon, at pagsama-samahin ang magkakaugnay na tala: ang mga tala mo sa ebanghelismo sa “Ebanghelismo”, ang iyong mga panalangin sa “Panalangin”.',
    },
    sections: [
      {
        heading: { en: 'Hold a note, drag it in', tl: 'Pindutin nang matagal ang tala, i-drag ito papasok' },
        text: {
          en: 'Press New folder above your notes and type a name. Then press and hold a note until it lifts, and drag it onto a folder, with a mouse or a finger. A folder with notes in it has paper sticking out, and its number says how many.',
          tl: 'Pindutin ang Bagong folder sa itaas ng iyong mga tala at mag-type ng pangalan. Saka pindutin nang matagal ang isang tala hanggang umangat ito, at i-drag ito sa isang folder, gamit ang mouse o daliri. May papel na nakausli sa folder na may laman, at sinasabi ng numero nito kung ilan.',
        },
        pictures: [
          {
            src: noteFolders,
            alt: {
              en: 'My notes with a blue Evangelism folder with a fish on it holding 2 notes, a lavender Prayer folder with a dove holding 1, and a New folder tile',
              tl: 'Ang Aking mga tala na may asul na folder na Evangelism na may isda at 2 tala, lavender na folder na Prayer na may kalapati at 1 tala, at ang Bagong folder',
            },
          },
        ],
      },
      {
        heading: { en: '18 colors and 19 icons', tl: '18 kulay at 19 na icon' },
        text: {
          en: 'Give each folder its own look. Press New folder, or open a folder you already have and press Edit in its title bar. Under the name, pick a little picture for its front (a cross, a Bible, a dove, a fish, a church, the world, music, a flame and more), then a color. Every color shows your icon, so you can see how it will look before you save.',
          tl: 'Bigyan ang bawat folder ng sariling itsura. Pindutin ang Bagong folder, o buksan ang folder na mayroon ka na at pindutin ang I-edit sa title bar nito. Sa ilalim ng pangalan, pumili ng maliit na larawan para sa harap nito (krus, Bibliya, kalapati, isda, simbahan, mundo, musika, apoy at marami pa), saka ng kulay. Makikita ang icon mo sa bawat kulay, kaya alam mo na ang itsura nito bago mo i-save.',
        },
        pictures: [
          {
            src: folderIcons,
            alt: {
              en: 'Editing a folder: a row of 20 icon choices with the globe picked, and under it 18 colored folders to choose from, each showing the globe',
              tl: 'Pag-edit ng folder: 20 pagpipiliang icon na napili ang mundo, at sa ilalim nito ang 18 makukulay na folder na pagpipilian, bawat isa ay may mundo',
            },
          },
        ],
      },
      {
        heading: { en: 'Open a folder like a window', tl: 'Buksan ang folder na parang window' },
        text: {
          en: 'Tap a folder to see its notes in a window of its color. Edit changes its name, color or icon. To take a note out, drag it to Back to desktop, or press Move on any note instead of dragging. Deleting a folder never deletes notes: they go back to the desktop. Search still looks through every note and shows which folder each one is in.',
          tl: 'Pindutin ang isang folder para makita ang mga tala nito sa isang window na kakulay nito. Sa I-edit, mapapalitan ang pangalan, kulay o icon nito. Para ilabas ang isang tala, i-drag ito sa Ibalik sa desktop, o pindutin ang Ilipat sa kahit anong tala sa halip na mag-drag. Hindi kailanman nabubura ang mga tala kapag binura ang folder: babalik sila sa desktop. Hinahanap pa rin ng Search ang bawat tala at ipinapakita kung saang folder ito nakalagay.',
        },
        pictures: [
          {
            src: folderOpen,
            alt: {
              en: 'The Evangelism folder open as a blue window with its two notes inside',
              tl: 'Ang folder na Evangelism na bukas bilang asul na window, kasama ang dalawang tala nito',
            },
          },
        ],
      },
      {
        heading: { en: 'Private, like your notes', tl: 'Pribado, gaya ng iyong mga tala' },
        text: {
          en: 'Folder names, and which note is in which folder, are locked on your device before they are saved, so nobody else can read them: not friends, and not the admin. They follow you to every device where you unlock your notes.',
          tl: 'Naka-lock sa iyong device ang mga pangalan ng folder, at kung aling tala ang nasa aling folder, bago ito i-save, kaya walang ibang makakabasa: hindi ang mga kaibigan, at hindi ang admin. Susunod ang mga ito sa bawat device kung saan mo binubuksan ang iyong mga tala.',
        },
      },
    ],
  },
  {
    id: '2026-11-22-jesus-visits',
    date: '2026-11-22',
    title: { en: 'Jesus visits your tree', tl: 'Dinadalaw ni Hesus ang iyong puno' },
    intro: {
      en: 'Every now and then, Jesus comes to visit your tree, and the note you write while He’s there grows your tree 3×. There’s also a new tree: the coconut palm.',
      tl: 'Paminsan-minsan, dumadalaw si Hesus sa iyong puno, at 3× ang ipapalago sa iyong puno ng talang isusulat mo habang narito Siya. May bago ring puno: ang niyog.',
    },
    sections: [
      {
        heading: { en: 'A surprise visit', tl: 'Isang sorpresang pagdalaw' },
        text: {
          en: 'You won’t know when He’s coming: on some days, at a different time each day, Jesus walks up to your tree and stays for a while. A small sign in the top corner tells you He’s there, so nothing covers your tree.',
          tl: 'Hindi mo malalaman kung kailan Siya darating: sa ilang araw, sa ibang oras bawat araw, lalapit si Hesus sa iyong puno at mananatili nang ilang sandali. May maliit na karatula sa itaas na sulok na nagsasabing narito Siya, kaya walang nakatakip sa iyong puno.',
        },
        pictures: [
          {
            src: jesusVisit,
            alt: {
              en: 'Jesus in a white robe and red sash, with His hand on an oak tree at sunset, and “Jesus is visiting · notes grow 3×” in the corner',
              tl: 'Si Hesus na nakaputing damit at pulang banda, nakahawak sa isang punong roble sa paglubog ng araw, at “Narito si Hesus · 3× ang paglago” sa sulok',
            },
          },
        ],
      },
      {
        heading: { en: 'Your next note grows 3×', tl: '3× ang paglago ng susunod mong tala' },
        text: {
          en: 'Write a note while He’s visiting and it gives your tree three times the growth. Today’s note shows it as you write. Jesus blesses that note, then goes on His way. Your note stays locked so only you can read it: only its growth is tripled.',
          tl: 'Sumulat ng tala habang dumadalaw Siya at tatlong beses ang ipapalago nito sa iyong puno. Makikita mo ito sa Tala ngayong araw habang sumusulat ka. Pagpapalain ni Hesus ang talang iyon, saka Siya magpapatuloy sa Kanyang lakad. Nananatiling naka-lock ang iyong tala kaya ikaw lang ang makakabasa: ang paglago lang nito ang tinatriple.',
        },
        pictures: [
          {
            src: jesusNote3x,
            alt: {
              en: 'Today’s note with “Jesus is visiting · 3× growth +37 × 3” among the reasons, for +111 growth',
              tl: 'Ang Tala ngayong araw na may “Narito si Hesus · 3× na paglago +37 × 3” sa mga dahilan, para sa +111 na paglago',
            },
          },
        ],
      },
      {
        heading: { en: 'He walks about and touches your tree', tl: 'Naglalakad Siya at hinahawakan ang iyong puno' },
        text: {
          en: 'While He’s there, Jesus walks around your tree, stops to look at it, and rests His hand on the trunk as light flows into it. He comes even when your tree is just a seed, and kneels down beside it. Tap Him and He waves. He only visits your own tree, not the trees you visit.',
          tl: 'Habang narito Siya, naglalakad si Hesus sa paligid ng iyong puno, humihinto para tingnan ito, at ipinapatong ang Kanyang kamay sa katawan nito habang dumadaloy ang liwanag dito. Dumarating Siya kahit binhi pa lang ang iyong puno, at yumuyuko sa tabi nito. I-tap Siya at kakaway Siya. Sa sarili mong puno lang Siya dumadalaw, hindi sa mga punong binibisita mo.',
        },
        row: true,
        pictures: [
          {
            src: jesusTouchClose,
            label: { en: 'At an oak', tl: 'Sa roble' },
            alt: { en: 'Close up: Jesus with His hand on an oak’s trunk, light flowing in', tl: 'Malapitan: si Hesus na nakahawak sa katawan ng roble, dumadaloy ang liwanag' },
          },
          {
            src: jesusSeedClose,
            label: { en: 'Beside a seed', tl: 'Sa tabi ng binhi' },
            alt: { en: 'Close up: Jesus kneeling down to a seed just planted', tl: 'Malapitan: si Hesus na yumuyuko sa binhing katatanim lang' },
          },
          {
            src: jesusPalmClose,
            label: { en: 'At a coconut palm', tl: 'Sa niyog' },
            alt: { en: 'Close up: Jesus with His hand on a coconut palm on the beach', tl: 'Malapitan: si Hesus na nakahawak sa isang niyog sa tabing-dagat' },
          },
        ],
      },
      {
        heading: { en: 'A new tree: the coconut palm', tl: 'Bagong puno: ang niyog' },
        text: {
          en: 'The coconut palm grows on a tropical beach: its fronds sway over the sand, coconuts hang under its crown, the sea runs out to an island, a bangka rests by the shore and crabs walk past. Choose it from the menu (Choose tree) — your growth stays the same.',
          tl: 'Sa isang tabing-dagat sa tropiko tumutubo ang niyog: umiindayog ang mga palapa nito sa ibabaw ng buhangin, nakabitin ang mga bunga sa ilalim ng korona nito, umaabot ang dagat hanggang sa isang pulo, may bangka sa may pampang at may mga alimangong dumaraan. Piliin ito sa menu (Pumili ng puno) — mananatili ang iyong paglago.',
        },
        pictures: [
          {
            src: landCoconut,
            alt: {
              en: 'A grown coconut palm on a sandy beach at noon, with the sea, an island, a bangka and crabs',
              tl: 'Isang malaking puno ng niyog sa mabuhanging tabing-dagat sa tanghali, may dagat, pulo, bangka at mga alimango',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-11-22-icon-fix',
    date: '2026-11-22',
    title: { en: 'Fixed: changing your profile icon', tl: 'Naayos: pagpapalit ng icon ng profile' },
    intro: {
      en: 'Some of you tried to pick a new profile icon and got an error instead. That’s fixed now — sorry for the trouble!',
      tl: 'Sinubukan ng ilan sa inyo na pumili ng bagong icon ng profile pero error ang lumabas. Naayos na iyon ngayon — paumanhin sa abala!',
    },
    sections: [
      {
        heading: { en: 'Pick your icon again', tl: 'Pumili muli ng iyong icon' },
        text: {
          en: 'If it didn’t work for you before, open Menu → My profile and press Change beside Your icon. Any icon on any background colour saves now, and your friends will see it next to your name.',
          tl: 'Kung hindi ito gumana sa iyo dati, buksan ang Menu → Aking profile at pindutin ang Palitan sa tabi ng Iyong icon. Mase-save na ang anumang icon sa anumang kulay sa likod, at makikita ito ng iyong mga kaibigan sa tabi ng iyong pangalan.',
        },
        pictures: [
          {
            src: profileIcons,
            alt: { en: 'My profile with the grid of pixel icons and the row of background colours', tl: 'Ang Aking profile na may mga pixel na icon at mga kulay sa likod' },
          },
        ],
      },
    ],
  },
  {
    id: '2026-11-20-pinned-note',
    date: '2026-11-20',
    title: { en: 'Share a note: pin it to your profile', tl: 'Magbahagi ng tala: i-pin ito sa iyong profile' },
    intro: {
      en: 'Wrote something you’d like your friends to read? Pin one note to your profile and it shows under your tree, for every member.',
      tl: 'May naisulat ka bang gusto mong mabasa ng iyong mga kaibigan? Mag-pin ng isang tala sa iyong profile at lalabas ito sa ilalim ng iyong puno, para sa lahat ng miyembro.',
    },
    sections: [
      {
        heading: { en: 'Pin it from My notes or your profile', tl: 'I-pin mula sa Aking mga tala o sa iyong profile' },
        text: {
          en: 'Press Pin on a note in My notes, or go to Menu → My profile → Shared note → Choose a note. It sits on a sheet of paper just under your tree (never over it), and under your tree when friends visit. Their pinned notes show the same way under theirs.',
          tl: 'Pindutin ang I-pin sa isang tala sa Aking mga tala, o pumunta sa Menu → My profile → Ibinahaging tala → Pumili ng tala. Nakalagay ito sa isang papel sa ilalim mismo ng iyong puno (hindi kailanman sa ibabaw nito), at sa ilalim ng iyong puno kapag dumadalaw ang mga kaibigan. Ganoon din lumalabas ang naka-pin nilang tala sa ilalim ng kanilang puno.',
        },
        pictures: [
          {
            src: pinnedNote,
            alt: {
              en: 'A friend’s pinned note on ruled paper with a red push-pin, under their tree',
              tl: 'Ang naka-pin na tala ng isang kaibigan sa papel na may guhit at pulang aspile, sa ilalim ng kanilang puno',
            },
          },
        ],
      },
      {
        heading: { en: 'Only that one note is shared', tl: 'Ang isang talang iyon lang ang ibinabahagi' },
        text: {
          en: 'Your notes stay locked so only you can read them. Pinning one saves a readable copy of just that note, and the app asks first. Editing the note updates the pin, and Unpin (or deleting the note) takes it down.',
          tl: 'Mananatiling naka-lock ang iyong mga tala kaya ikaw lang ang makakabasa. Kapag nag-pin ka ng isa, isang kopyang nababasa ng talang iyon lang ang mase-save, at magtatanong muna ang app. Kapag in-edit mo ang tala, susunod ang pin, at maaalis ito kapag pinindot mo ang Alisin ang pin (o binura ang tala).',
        },
      },
    ],
  },
  {
    id: '2026-11-18-profile-icons',
    date: '2026-11-18',
    title: { en: 'Profile icons', tl: 'Mga icon ng profile' },
    intro: {
      en: 'Pick a little pixel picture to stand beside your name — a crown, a dove, a cat in sunglasses, a snowman and more — on the colour you like.',
      tl: 'Pumili ng maliit na pixel na larawan na tatabi sa iyong pangalan — korona, kalapati, pusang naka-shades, taong-niyebe at iba pa — sa kulay na gusto mo.',
    },
    sections: [
      {
        heading: { en: 'Choose your icon', tl: 'Pumili ng iyong icon' },
        text: {
          en: 'Open Menu → My profile and press Change beside Your icon. There are forty-one to choose from, from a DJ cat with headphones to a hot-air balloon, and each sits on its own colour. Pick a different background if you like — sky, rose, mint, night and more — or none at all. Your friends see it next to your name in their list and on your profile, and you can switch any time.',
          tl: 'Buksan ang Menu → Aking profile at pindutin ang Palitan sa tabi ng Iyong icon. May apatnapu’t isang mapagpipilian, mula sa DJ na pusang may headphones hanggang sa lobo, at bawat isa ay may sariling kulay. Pumili ng ibang kulay sa likod kung gusto mo — langit, rosas, mint, gabi at iba pa — o wala. Makikita ito ng iyong mga kaibigan sa tabi ng iyong pangalan sa kanilang listahan at sa iyong profile, at mapapalitan mo ito anumang oras.',
        },
        pictures: [
          {
            src: profileIcons,
            alt: { en: 'My profile with the DJ cat chosen, the grid of pixel icons and the row of background colours', tl: 'Ang Aking profile na napili ang DJ na pusa, ang mga pixel na icon at ang mga kulay sa likod' },
          },
        ],
      },
    ],
  },
  {
    id: '2026-11-18-edit-notes',
    date: '2026-11-18',
    title: { en: 'Edit your notes', tl: 'I-edit ang iyong mga tala' },
    intro: {
      en: 'Spotted a typo, or remembered something you meant to write? You can now change your older notes.',
      tl: 'May napansing mali sa pagsulat, o may naalalang gusto mong isulat? Mababago mo na ngayon ang iyong mga lumang tala.',
    },
    sections: [
      {
        heading: { en: 'Press Edit on any note', tl: 'Pindutin ang I-edit sa anumang tala' },
        text: {
          en: 'In My notes, press Edit beside a note to change its subject or words, then Save changes. The note keeps its date and the growth it already gave your tree, and it stays locked so only you can read it. A note written offline can be edited too, before it uploads.',
          tl: 'Sa Aking mga tala, pindutin ang I-edit sa tabi ng isang tala para baguhin ang paksa o mga salita nito, saka I-save ang pagbabago. Mananatili ang petsa ng tala at ang paglagong naibigay na nito sa iyong puno, at mananatili itong naka-lock kaya ikaw lang ang makakabasa. Maaari ring i-edit ang talang isinulat offline, bago pa ito ma-upload.',
        },
      },
    ],
  },
  {
    id: '2026-11-16-more-trees',
    date: '2026-11-16',
    title: { en: 'Twelve new trees', tl: 'Labindalawang bagong puno' },
    intro: {
      en: 'There are twelve more trees to choose from, and each one grows in its own native land.',
      tl: 'Labindalawa pang puno ang mapagpipilian, at bawat isa ay lumalago sa sarili nitong katutubong lupain.',
    },
    sections: [
      {
        heading: { en: 'Twelve new trees, twelve new lands', tl: 'Labindalawang bagong puno, labindalawang bagong lupain' },
        text: {
          en: 'The jacaranda now grows in Argentina, the rainbow eucalyptus by the sea in Mindanao, the Socotra tree below the cliffs of its island home, the royal poinciana on the red hills of Madagascar, the golden shower in India, the magnolia in the southern United States, the blue spruce below Colorado’s mountains, the Persian silk tree in Iran, the baobab in sight of Kilimanjaro, the ginkgo among the granite peaks of eastern China, the pink trumpet by the bay of Rio in Brazil, and the monkey puzzle beneath Chile’s volcanoes. Choose a tree from the menu to visit its land.',
          tl: 'Tumutubo na ngayon ang jacaranda sa Argentina, ang bagras sa tabing-dagat ng Mindanao, ang puno ng Socotra sa paanan ng mga talampas ng isla nito, ang arbol de fuego sa mapupulang burol ng Madagascar, ang golden shower sa India, ang magnolia sa timog ng Estados Unidos, ang asul na spruce sa paanan ng mga bundok ng Colorado, ang Persian silk sa Iran, ang baobab na tanaw ang Kilimanjaro, ang ginkgo sa gitna ng mga batong tuktok ng silangang Tsina, ang rosas na trumpeta sa tabi ng look ng Rio sa Brazil, at ang monkey puzzle sa paanan ng mga bulkan ng Chile. Pumili ng puno sa menu para bisitahin ang lupain nito.',
        },
        row: true,
        pictures: [
          [landJacaranda, 'jacaranda', 'Argentina', 'jacaranda', 'Argentina'],
          [landEucalyptus, 'rainbow eucalyptus', 'Mindanao', 'bagras', 'Mindanao'],
          [landSocotra, 'Socotra tree', 'Socotra, Yemen', 'puno ng Socotra', 'Socotra, Yemen'],
          [landPoinciana, 'royal poinciana', 'Madagascar', 'arbol de fuego', 'Madagascar'],
          [landGoldenshower, 'golden shower tree', 'India', 'golden shower', 'India'],
          [landMagnolia, 'magnolia', 'the southern United States', 'magnolia', 'timog ng Estados Unidos'],
          [landSpruce, 'blue spruce', 'Colorado', 'asul na spruce', 'Colorado'],
          [landSilktree, 'Persian silk tree', 'Iran', 'Persian silk', 'Iran'],
          [landBaobab, 'baobab', 'Tanzania', 'baobab', 'Tanzania'],
          [landGinkgo, 'ginkgo', 'eastern China', 'ginkgo', 'silangang Tsina'],
          [landTrumpet, 'pink trumpet tree', 'Brazil', 'rosas na trumpeta', 'Brazil'],
          [landMonkeypuzzle, 'monkey puzzle', 'Chile', 'monkey puzzle', 'Chile'],
        ].map(([src, tree, en, treeTl, tl]) => ({
          src,
          label: { en: cap(en), tl: cap(tl) },
          alt: { en: `The ${tree} in its native land, ${en}`, tl: `Ang ${treeTl} sa katutubong lupain nito, ${tl}` },
        })),
      },
    ],
  },
  {
    id: '2026-11-16-lamp-posts',
    date: '2026-11-16',
    title: { en: 'Lamp posts', tl: 'Mga poste ng ilawan' },
    intro: {
      en: 'Your lamp now hangs on a little wooden post beside your tree — and so does every friend’s.',
      tl: 'Nakasabit na ngayon ang iyong ilawan sa isang maliit na posteng kahoy sa tabi ng iyong puno — gayundin ang sa bawat kaibigan.',
    },
    sections: [
      {
        heading: { en: 'A lamp post by your tree', tl: 'Poste ng ilawan sa tabi ng iyong puno' },
        text: {
          en: 'The lantern hangs on a chain from a wooden post in the grass, burning in your streak’s colour. When a note makes your streak longer, it flares up there too.',
          tl: 'Nakasabit sa kadena ang ilawan mula sa isang posteng kahoy sa damuhan, nagliliyab sa kulay ng iyong sunod-sunod na araw. Kapag humaba ito dahil sa isang tala, lumalagablab din ito roon.',
        },
        pictures: [{ src: lampPostMine, alt: { en: 'An oak tree with the streak card in the corner and a lamp post with an orange flame beside it', tl: 'Isang punong roble na may kard ng streak sa sulok at poste ng ilawan na may kahel na apoy sa tabi nito' } }],
      },
      {
        heading: { en: 'Your friends’ lamp posts', tl: 'Ang mga poste ng ilawan ng iyong mga kaibigan' },
        text: {
          en: 'Visit a friend’s tree and their lantern hangs on their own post. No names or numbers — just the colour of their fire, so you can see how they’re keeping on.',
          tl: 'Bisitahin ang puno ng kaibigan at nakasabit ang kanyang ilawan sa sarili niyang poste. Walang pangalan o numero — kulay lang ng kanyang apoy, para makita mo kung paano siya nagpapatuloy.',
        },
        pictures: [{ src: lampPostFriend, alt: { en: 'A friend’s cherry tree with a lamp post and a blue Sapphire flame', tl: 'Ang punong sakura ng kaibigan na may poste ng ilawan at asul na apoy na Sapiro' } }],
      },
      {
        heading: { en: 'Swing it, and see it at night', tl: 'Iugoy ito, at tingnan sa gabi' },
        text: {
          en: 'Press a lamp post and the lantern swings on its chain while the fire leaps up. After dark the wood fades into the night and the lantern lights the ground around it.',
          tl: 'Pindutin ang poste at uugoy ang ilawan sa kadena habang lumalaki ang apoy. Pagdilim, naglalaho ang kahoy sa gabi at iniilawan ng ilawan ang lupa sa paligid nito.',
        },
        pictures: [{ src: lampPostNight, alt: { en: 'The lamp post at night, its blue flame lighting the ground', tl: 'Ang poste ng ilawan sa gabi, iniilawan ng asul na apoy ang lupa' } }],
      },
      {
        heading: { en: 'Hide the streak card', tl: 'Itago ang kard ng streak' },
        text: {
          en: 'Prefer a cleaner view? Press × on the streak card. A small chip with your days stays in its place — press it to bring the card back. Your lamp post keeps burning either way.',
          tl: 'Gusto mo ng mas malinis na tanaw? Pindutin ang × sa kard ng streak. May maliit na tatak ng iyong mga araw na papalit dito — pindutin ito para ibalik ang kard. Patuloy na nagliliyab ang iyong poste ng ilawan alinman dito.',
        },
        pictures: [{ src: streakCardHidden, alt: { en: 'The tree with the streak card hidden: only a small “9 days” chip and the lamp post', tl: 'Ang puno na nakatago ang kard ng streak: isang maliit na tatak na “9 araw” at ang poste ng ilawan na lang' } }],
      },
    ],
  },
  {
    id: '2026-11-16-streak-lamp',
    date: '2026-11-16',
    title: { en: 'The streak lamp', tl: 'Ang ilawan ng sunod-sunod na araw' },
    intro: {
      en: 'Your tree has a new companion: a little brass lamp that keeps count of the days you write in a row.',
      tl: 'May bagong kasama ang iyong puno: isang maliit na ilawang tanso na nagbibilang ng sunod-sunod na araw ng iyong pagsusulat.',
    },
    sections: [
      {
        heading: { en: 'A lamp for your daily streak', tl: 'Ilawan para sa sunod-sunod mong araw' },
        text: {
          en: 'Write a note each day and the lamp in the corner of your tree stays lit. Today only breaks the streak once the day is over, so there is always time to write. When the streak grows, the fire flares up.',
          tl: 'Sumulat ng tala araw-araw at mananatiling may sindi ang ilawan sa sulok ng iyong puno. Mapuputol lang ang sunod-sunod na araw kapag tapos na ang araw, kaya may oras ka pang sumulat. Kapag humaba ito, lumalagablab ang apoy.',
        },
        pictures: [{ src: lampNewFlame, alt: { en: 'The lamp flaring up with the message “New flame: Gold!”', tl: 'Lumalagablab ang ilawan at may mensaheng “Bagong apoy: Ginto!”' } }],
      },
      {
        heading: { en: 'Seven flames to reach', tl: 'Pitong apoy na maaabot' },
        text: {
          en: 'The flame changes colour as you keep going: Ember from the first day, then Gold at 10 days, Emerald at 20, Sky at 30, Sapphire at 50, Violet at 100 and Glory at 200.',
          tl: 'Nagbabago ang kulay ng apoy habang nagpapatuloy ka: Baga sa unang araw, Ginto sa 10 araw, Esmeralda sa 20, Langit sa 30, Sapiro sa 50, Lila sa 100 at Kaluwalhatian sa 200.',
        },
        row: true,
        pictures: [
          [flame001, 1, 'Ember', 'Baga'],
          [flame010, 10, 'Gold', 'Ginto'],
          [flame020, 20, 'Emerald', 'Esmeralda'],
          [flame030, 30, 'Sky', 'Langit'],
          [flame050, 50, 'Sapphire', 'Sapiro'],
          [flame100, 100, 'Violet', 'Lila'],
          [flame200, 200, 'Glory', 'Kaluwalhatian'],
        ].map(([src, n, en, tl]) => ({
          src: src as string,
          label: days(n as number),
          alt: { en: `The ${en} flame, at ${n} ${n === 1 ? 'day' : 'days'}`, tl: `Ang apoy na ${tl}, sa ${n} araw` },
        })),
      },
      {
        heading: { en: 'Tap the lamp', tl: 'Pindutin ang ilawan' },
        text: {
          en: 'Press the lamp and it swings on its ring, the fire leaps up and light shines out. Press it a few times quickly and it blazes even brighter.',
          tl: 'Pindutin ang ilawan at uugoy ito, lalaki ang apoy at sisinag ang liwanag. Pindutin nang ilang beses nang mabilis at lalo pa itong magliliyab.',
        },
        pictures: [{ src: lampStoked, alt: { en: 'The lamp swinging, with a burst of golden light around it', tl: 'Umuugoy ang ilawan at may sumisinag na gintong liwanag' } }],
      },
      {
        heading: { en: 'A tree left alone loses its leaves', tl: 'Nalalagas ang dahon ng punong pinabayaan' },
        text: {
          en: 'If no note is written for a few days, the leaves start to fall, and after two weeks the branches are bare. Don’t worry — your growth is never lost, and one note brings the leaves back.',
          tl: 'Kapag walang tala nang ilang araw, magsisimulang malagas ang mga dahon, at pagkalipas ng dalawang linggo ay wala nang dahon ang mga sanga. Huwag mag-alala — hindi nawawala ang iyong paglago, at isang tala lang ay babalik ang mga dahon.',
        },
        pictures: [{ src: leavesFalling, alt: { en: 'A tree losing its leaves after 8 days without a note', tl: 'Isang punong nalalagasan ng dahon pagkatapos ng 8 araw na walang tala' } }],
      },
      {
        heading: { en: 'Your friends’ lamps', tl: 'Ang mga ilawan ng iyong mga kaibigan' },
        text: {
          en: 'Visit a friend’s tree and you’ll see their lamp too, so you can cheer each other on.',
          tl: 'Bisitahin ang puno ng kaibigan at makikita mo rin ang kanyang ilawan, para makapagpalakasan kayo ng loob.',
        },
        pictures: [{ src: friendLamp, alt: { en: 'A friend’s cherry tree with a blue Sapphire flame at 52 days', tl: 'Ang punong sakura ng kaibigan na may asul na apoy na Sapiro sa 52 araw' } }],
      },
    ],
  },
  {
    id: '2026-11-16-usernames-lands',
    date: '2026-11-16',
    title: { en: 'Usernames and native lands', tl: 'Mga username at katutubong lupain' },
    intro: {
      en: 'Signing in is simpler, and every tree now grows in the land it comes from.',
      tl: 'Mas madali na ang pag-sign in, at bawat puno ay lumalago na sa lupaing pinagmulan nito.',
    },
    sections: [
      {
        heading: { en: 'Sign in with a username', tl: 'Mag-sign in gamit ang username' },
        text: {
          en: 'Accounts now use a username instead of an email address. If you joined with an email, you’ll be asked to choose a username once — your password stays the same.',
          tl: 'Username na ang gamit ng mga account sa halip na email. Kung email ang ginamit mo sa pagsali, hihilingin sa iyong pumili ng username nang isang beses — hindi magbabago ang iyong password.',
        },
      },
      {
        heading: { en: 'Each tree in its own land', tl: 'Bawat puno sa sariling lupain' },
        text: {
          en: 'The oak grows in the English countryside, the sakura below Mt Fuji in Japan, the maple by Canada’s lakes and mountains, the apple in Kazakhstan’s orchards, the birch in the forests of Russia and Finland, the willow by a river in China, and the pine on the rice terraces of the Philippines. Choose a tree from the menu to visit its land.',
          tl: 'Sa kanayunan ng Inglatera tumutubo ang roble, sa paanan ng Bundok Fuji sa Hapon ang sakura, sa tabi ng mga lawa at bundok ng Canada ang maple, sa mga taniman ng Kazakhstan ang mansanas, sa mga kagubatan ng Rusya at Finland ang birch, sa tabi ng ilog sa Tsina ang willow, at sa mga hagdan-hagdang palayan ng Pilipinas ang pino. Pumili ng puno sa menu para bisitahin ang lupain nito.',
        },
        row: true,
        pictures: [
          [landOak, 'oak', 'England', 'Roble', 'Inglatera'],
          [landSakura, 'sakura', 'Japan', 'Sakura', 'Hapon'],
          [landMaple, 'maple', 'Canada', 'Maple', 'Canada'],
          [landApple, 'apple', 'Kazakhstan', 'Mansanas', 'Kazakhstan'],
          [landBirch, 'birch', 'Russia and Finland', 'Birch', 'Rusya at Finland'],
          [landWillow, 'willow', 'China', 'Willow', 'Tsina'],
          [landPine, 'pine', 'the Philippines', 'Pino', 'Pilipinas'],
        ].map(([src, tree, en, treeTl, tl]) => ({
          src,
          label: { en: en.replace(/^the /, 'The '), tl },
          alt: { en: `The ${tree} tree in its native land, ${en}`, tl: `Ang punong ${treeTl.toLowerCase()} sa katutubong lupain nito, ${tl}` },
        })),
      },
    ],
  },
  {
    id: '2026-11-15-private-notes',
    date: '2026-11-15',
    title: { en: 'Private notes, Tagalog and offline', tl: 'Pribadong tala, Tagalog at offline' },
    intro: {
      en: 'Your notes are safer, Rooted speaks Tagalog, and it works even without a connection.',
      tl: 'Mas ligtas na ang iyong mga tala, marunong nang mag-Tagalog ang Rooted, at gumagana ito kahit walang koneksyon.',
    },
    sections: [
      {
        heading: { en: 'Notes only you can read', tl: 'Mga talang ikaw lang ang makakabasa' },
        text: {
          en: 'Notes are locked on your device before they are saved, so not even the admin can read them. Keep your recovery key somewhere safe (Menu → Recovery key).',
          tl: 'Nila-lock ang mga tala sa iyong device bago i-save, kaya kahit ang admin ay hindi makakabasa ng mga ito. Itago ang iyong recovery key sa ligtas na lugar (Menu → Recovery key).',
        },
      },
      {
        heading: { en: 'Tagalog, install and offline', tl: 'Tagalog, pag-install at offline' },
        text: {
          en: 'Switch the language at the bottom of the menu. Install Rooted on your phone or computer, and notes written offline are saved as soon as you’re back online.',
          tl: 'Palitan ang wika sa ibaba ng menu. I-install ang Rooted sa iyong telepono o computer, at mase-save ang mga talang isinulat offline pagbalik mo online.',
        },
      },
    ],
  },
];

/** Updates about what's being tried out, newest first: each shows once its release is out. */
export const WAITING: Update[] = [
  {
    id: '2026-12-24-event-stays-on',
    date: '2026-12-24',
    needs: 'christmas_event',
    until: 'christmas_ended',
    title: { en: 'The Christmas event goes on', tl: 'Tuloy pa ang Pamaskong event' },
    intro: {
      en: 'The Christmas event won’t end on December 26. You have more time to finish your tasks and win decorations and profile covers.',
      tl: 'Hindi matatapos sa Disyembre 26 ang Pamaskong event. May dagdag na panahon ka pa para tapusin ang mga gawain at manalo ng mga dekorasyon at profile cover.',
    },
    sections: [
      {
        heading: { en: 'Claim what you’ve won', tl: 'Kunin ang mga napanalunan mo' },
        text: {
          en: 'When a task is done, press Claim before the event ends. The tasks and their Claim buttons go away when it does.',
          tl: 'Kapag tapos na ang isang gawain, pindutin ang Kunin bago matapos ang event. Mawawala ang mga gawain at ang mga button na Kunin kapag natapos ito.',
        },
      },
      {
        heading: { en: 'Your items stay yours', tl: 'Mananatiling sa iyo ang mga item mo' },
        text: {
          en: 'Every decoration and profile cover you’ve claimed stays in your account after the event. Use them any time in Menu → Decorations and Menu → Profile customization.',
          tl: 'Mananatili sa iyong account ang bawat dekorasyon at profile cover na nakuha mo kahit tapos na ang event. Magagamit mo ang mga ito kahit kailan sa Menu → Mga dekorasyon at Menu → I-customize ang profile.',
        },
      },
    ],
  },
  {
    id: '2026-12-23-watering',
    date: '2026-12-23',
    needs: 'watering',
    title: { en: 'Water a friend’s tree', tl: 'Diligan ang puno ng kaibigan' },
    intro: {
      en: 'Visiting a friend? Water their tree, and let them know someone is thinking of them. Rooted can now send notifications too.',
      tl: 'Bumibisita ka ba sa kaibigan? Diligan ang puno niya, at ipaalam na may nakaalala sa kanya. Makapagpapadala na rin ang Rooted ng mga notification.',
    },
    sections: [
      {
        heading: { en: 'Five pours a day', tl: 'Limang buhos sa isang araw' },
        text: {
          en: 'Visit any friend’s tree and press Water. You have 5 pours a day, for one friend or shared among several. A healthy tree gets flowers at its foot. A tree that’s losing its leaves gets a few buds and tiny leaves with each pour, but only your friend’s own note brings back all the leaves. What you pour shows for 3 days, and your friend sees that you came.',
          tl: 'Bisitahin ang puno ng sinumang kaibigan at pindutin ang Diligan. May 5 buhos ka bawat araw, para sa isang kaibigan o hati-hati sa ilan. Ang malusog na puno ay magkakaroon ng mga bulaklak sa paanan. Ang punong nalalagasan ng dahon ay magkakaroon ng ilang usbong at maliliit na dahon sa bawat buhos, pero ang sariling tala lang ng kaibigan mo ang makapagbabalik ng lahat ng dahon. Tatlong araw makikita ang ibinuhos mo, at makikita ng kaibigan mo na dumaan ka.',
        },
        pictures: [
          {
            src: wateringPour,
            alt: { en: 'A red watering can pouring water at the foot of a bare oak', tl: 'Pulang pandilig na nagbubuhos ng tubig sa paanan ng isang oak na walang dahon' },
          },
          {
            src: wateringHealthy,
            alt: { en: 'A leafy oak after 5 pours, with new flowers beside its trunk', tl: 'Isang madahong oak pagkatapos ng 5 buhos, may mga bagong bulaklak sa tabi ng katawan nito' },
          },
          {
            src: watering5,
            alt: { en: 'A bare oak after 5 pours, with buds and small leaves on some twigs', tl: 'Isang oak na walang dahon pagkatapos ng 5 buhos, may mga usbong at maliliit na dahon sa ilang sanga' },
          },
        ],
      },
      {
        heading: { en: 'Turn on notifications', tl: 'Buksan ang mga notification' },
        text: {
          en: 'Switch on Notifications in the menu, and this device tells you when a friend waters your tree, and reminds you at 8 PM (Philippine time) on days you haven’t written. Nothing from your notes is ever in them. On an iPhone, add Rooted to your Home Screen first.',
          tl: 'Buksan ang Mga notification sa menu, at sasabihan ka ng device na ito kapag may kaibigang nagdilig ng iyong puno, at paaalalahanan ka tuwing 8 PM (oras sa Pilipinas) sa mga araw na hindi ka pa nagsusulat. Walang anumang mula sa mga tala mo ang isinasama rito. Sa iPhone, idagdag muna ang Rooted sa Home Screen.',
        },
        pictures: [{ src: notificationsSwitch, alt: { en: 'The Notifications switch in the menu, turned on', tl: 'Ang switch ng Mga notification sa menu, nakabukas' } }],
      },
    ],
  },
  {
    id: '2026-12-05-starlight',
    date: '2026-12-05',
    needs: 'starlight',
    title: { en: 'Starlight: a big star over your tree', tl: 'Liwanag ng Bituin: isang malaking bituin sa iyong puno' },
    intro: {
      en: 'Every 70 minutes the sky over your tree turns dark for 10 minutes, a big, bright star shines on it, and every note you write then grows your tree 1.5×. It came with Christmas, and it stays after it.',
      tl: 'Tuwing 70 minuto, didilim ang langit sa iyong puno nang 10 minuto, magniningning dito ang isang malaki at maliwanag na bituin, at lalago nang 1.5× ang iyong puno sa bawat talang isusulat mo habang ganoon. Dumating ito kasabay ng Pasko, at mananatili ito pagkatapos.',
    },
    sections: [
      {
        heading: { en: 'A big, bright star', tl: 'Isang malaki at maliwanag na bituin' },
        text: {
          en: 'Like the star that led the wise men to Jesus, it shines right over your tree and lights it up, brightest on the leaves that face it. Everyone sees it at the same moment, on every tree: yours, and your friends’ when you visit.',
          tl: 'Gaya ng bituing gumabay sa mga pantas patungo kay Hesus, nagniningning ito mismo sa ibabaw ng iyong puno at pinaliliwanag ito, pinakamaliwanag sa mga dahong nakaharap dito. Sabay-sabay itong nakikita ng lahat, sa bawat puno: sa iyo, at sa mga kaibigan mo kapag bumisita ka.',
        },
        pictures: [
          {
            src: starlightTree,
            alt: {
              en: 'An oak under a dark, starry sky: a big, bright star with long rays shines right above it, the Milky Way crosses the sky, and the leaves are lit bright green',
              tl: 'Isang roble sa ilalim ng madilim at mabituing langit: isang malaki at maliwanag na bituing may mahahabang sinag ang nagniningning mismo sa ibabaw nito, tumatawid sa langit ang Milky Way, at maliwanag na berde ang mga dahon',
            },
          },
        ],
      },
      {
        heading: { en: 'The Milky Way and shooting stars', tl: 'Ang Milky Way at mga bulalakaw' },
        text: {
          en: 'While it shines, the Milky Way comes out across the sky, a cloudy band of thousands of tiny twinkling stars, and shooting stars streak past. Then the sky goes back to the time of day, and an hour later the star comes again.',
          tl: 'Habang nagniningning ito, lumalabas sa langit ang Milky Way, isang maulap na hanay ng libu-libong maliliit na kumikislap na bituin, at dumaraan ang mga bulalakaw. Pagkatapos, babalik ang langit sa oras ng araw, at makalipas ang isang oras, darating ulit ang bituin.',
        },
        pictures: [
          {
            src: starlightSky,
            alt: {
              en: 'A pine with the big star shining at its tip, under the Milky Way',
              tl: 'Isang pino na may malaking bituing nagniningning sa dulo nito, sa ilalim ng Milky Way',
            },
          },
        ],
      },
      {
        heading: { en: 'Notes grow your tree 1.5×', tl: 'Lalago nang 1.5× ang iyong puno sa mga tala' },
        text: {
          en: 'The star beside the greeting on your tree counts down to the next one. While it shines it turns gold and shows the time left, and the note box shows the growth your note will give. When Jesus is visiting, His 3× counts instead.',
          tl: 'Binibilang ng bituin sa tabi ng pagbati sa iyong puno kung kailan ang susunod. Habang nagniningning ito, nagiging ginto ito at ipinapakita ang natitirang oras, at ipinapakita ng kahon ng tala ang paglagong ibibigay ng iyong tala. Kapag dumadalaw si Hesus, ang Kanyang 3× ang bibilangin.',
        },
        pictures: [
          {
            src: starlightNote,
            alt: {
              en: 'The note box while the star shines: a gold tag says Starlight, 1.5× growth, plus 40 times 1.5, and the note will give 60 growth',
              tl: 'Ang kahon ng tala habang nagniningning ang bituin: may gintong tag na Liwanag ng Bituin, 1.5× na paglago, plus 40 times 1.5, at magbibigay ng 60 na paglago ang tala',
            },
          },
        ],
      },
      {
        heading: { en: 'Your decorations light up the night', tl: 'Nagliliwanag sa gabi ang iyong mga dekorasyon' },
        text: {
          en: 'After dark, the Christmas lights, the hanging sticks, the star and the lanterns light up the leaves around them in their own colours, and the whole tree glows softly.',
          tl: 'Pagdilim, pinaliliwanag ng Christmas lights, ng mga nakabiting patpat, ng bituin at ng mga lampara ang mga dahon sa paligid nila sa sarili nilang mga kulay, at marahang kumikinang ang buong puno.',
        },
        row: true,
        pictures: [
          {
            src: xmasNightSticks,
            label: { en: 'Hanging sticks', tl: 'Nakabiting patpat' },
            alt: {
              en: 'An oak at night hung with glowing sticks in red, gold, green and blue, the leaves around each one lit in its colour',
              tl: 'Isang roble sa gabi na may nakabiting kumikinang na mga patpat na pula, ginto, berde at asul, at may liwanag sa kulay nito ang mga dahon sa paligid ng bawat isa',
            },
          },
          {
            src: xmasNightStar,
            label: { en: 'Star', tl: 'Bituin' },
            alt: {
              en: 'A pine at night hung with little gold stars, the boughs around each one lit warm gold',
              tl: 'Isang pino sa gabi na may nakasabit na maliliit na gintong bituin, at may mainit na gintong liwanag ang mga sanga sa paligid ng bawat isa',
            },
          },
          {
            src: xmasNightLanterns,
            label: { en: 'Lanterns', tl: 'Lampara' },
            alt: {
              en: 'A sakura at night hung with little lanterns, each throwing a warm pool of light on the pink blossoms',
              tl: 'Isang sakura sa gabi na may nakasabit na maliliit na lampara, bawat isa may mainit na liwanag sa mga rosas na bulaklak',
            },
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-01-christmas',
    date: '2026-12-01',
    needs: 'christmas_event',
    title: { en: 'Christmas in Rooted', tl: 'Pasko sa Rooted' },
    intro: {
      en: 'Christmas has come to your garden. While the Christmas event is on, win decorations for your tree and covers for your profile by coming back and writing faith notes.',
      tl: 'Dumating na ang Pasko sa iyong hardin. Habang tuloy ang Pamaskong event, manalo ng mga dekorasyon para sa iyong puno at mga cover para sa iyong profile sa pagbabalik at pagsusulat ng mga tala ng pananampalataya.',
    },
    sections: [
      {
        heading: { en: 'Christmas tasks', tl: 'Mga pamaskong gawain' },
        text: {
          en: 'Press the little list beside the greeting on your tree to see every task and how far you have got (the little tree beside it opens the whole event). Coming back on 1, 2 and 5 days wins the common items. Writing 3, 5 or 7 faith notes in a day wins the rare and legendary ones. Log in on 7 days and write a Sunday Service note (a faith note on a Sunday, about the service) to win two legendary covers at once: David and Goliath, and Jesus. Then do it once more, to 14 days and 2 Sunday Service notes, to win two more: the northern lights and the Holy Bible. When a task is done, a red dot shows on the list: press Claim, and its items are yours to keep. The days don’t need to be in a row.',
          tl: 'Pindutin ang maliit na listahan sa tabi ng pagbati sa iyong puno para makita ang bawat gawain at kung gaano ka na kalayo (binubuksan ng maliit na puno sa tabi nito ang buong event). Ang pagbabalik sa 1, 2 at 5 araw ay nananalo ng mga karaniwang item. Ang pagsusulat ng 3, 5 o 7 tala ng pananampalataya sa isang araw ay nananalo ng mga bihira at maalamat. Mag-log in sa 7 araw at sumulat ng tala ng Sunday Service (tala ng pananampalataya sa araw ng Linggo, tungkol sa pagsamba) para manalo ng dalawang maalamat na cover nang sabay: si David at Goliath, at si Hesus. Pagkatapos ay ulitin ito, hanggang 14 araw at 2 tala ng Sunday Service, para manalo ng dalawa pa: ang northern lights at ang Banal na Bibliya. Kapag tapos na ang isang gawain, may pulang tuldok sa listahan: pindutin ang Kunin, at sa iyo na ang mga item nito. Hindi kailangang magkakasunod ang mga araw.',
        },
        pictures: [
          {
            src: xmasEvent,
            alt: {
              en: 'The tasks beside the tree: a red dot on the list, finished tasks with a Claim button, the rest with a progress bar and the items they win',
              tl: 'Ang mga gawain sa tabi ng puno: may pulang tuldok sa listahan, may button na Kunin ang mga tapos na, at may progress bar at mga item ang iba',
            },
          },
        ],
      },
      {
        heading: { en: 'Decorations for your tree', tl: 'Mga dekorasyon para sa iyong puno' },
        text: {
          en: 'Christmas lights, Christmas balls, a star, candy canes, lanterns, a snowman and gifts, and a snowy plain that covers the land around your tree in snow, with snow on its leaves and branches. One decoration hangs in your tree at a time; the snowman and the gifts stand beside it. Find them in Menu → Decorations.',
          tl: 'Christmas lights, Christmas ball, bituin, candy cane, lampara, snowman at mga regalo, at isang maniyebeng kapatagan na tumatakip ng niyebe sa lupain sa paligid ng iyong puno, may niyebe pa sa mga dahon at sanga nito. Isang dekorasyon lang ang nakasabit sa iyong puno sa isang pagkakataon; nakatayo sa tabi nito ang snowman at ang mga regalo. Makikita ang mga ito sa Menu → Mga dekorasyon.',
        },
        pictures: [
          {
            src: xmasDecorations,
            alt: {
              en: 'A sakura at night on a snowy plain, snow on its blossoms, with gold stars hung in it and a snowman and a pile of gifts beside it, under falling snow',
              tl: 'Isang sakura sa gabi sa maniyebeng kapatagan, may niyebe sa mga bulaklak nito, may nakasabit na gintong mga bituin at may snowman at tumpok ng mga regalo sa tabi nito, sa ilalim ng bumabagsak na niyebe',
            },
          },
        ],
      },
      {
        needs: 'starlight',
        heading: { en: 'Starlight', tl: 'Liwanag ng Bituin' },
        text: {
          en: 'Every 70 minutes the sky over your tree turns dark for 10 minutes and a big, bright star shines on it, like the star that led the wise men to Jesus. Notes you write while it shines grow your tree 1.5×. It isn’t only for Christmas: Starlight stays after December 26.',
          tl: 'Tuwing 70 minuto, didilim ang langit sa iyong puno nang 10 minuto at magniningning dito ang isang malaki at maliwanag na bituin, gaya ng bituing gumabay sa mga pantas patungo kay Hesus. Lalago nang 1.5× ang iyong puno sa mga talang isusulat mo habang nagniningning ito. Hindi lang ito pamasko: mananatili ang Liwanag ng Bituin pagkatapos ng Disyembre 26.',
        },
      },
      {
        heading: { en: 'Profile covers', tl: 'Mga profile cover' },
        text: {
          en: 'A picture behind your name in your friends’ Friends lists, on your profile card and at the top of your profile. The legendary ones move: a shooting star, a waving snowman, David and Goliath, Jesus throwing candy canes into the air, the northern lights over a frozen lake, and a Holy Bible in the snowy grass that opens and turns all its pages. Pick yours in Menu → Profile customization.',
          tl: 'Isang larawan sa likod ng iyong pangalan sa listahan ng Mga Kaibigan ng iyong mga kaibigan, sa iyong profile card at sa itaas ng iyong profile. Gumagalaw ang mga maalamat: isang bulalakaw, isang kumakaway na snowman, si David at Goliath, si Hesus na naghahagis ng mga candy cane sa hangin, ang northern lights sa ibabaw ng nagyeyelong lawa, at isang Banal na Bibliya sa maniyebeng damuhan na bumubukas at binubuklat ang lahat ng pahina nito. Piliin ang sa iyo sa Menu → I-customize ang profile.',
        },
        pictures: [
          {
            src: xmasCovers,
            alt: {
              en: 'Three friends in the Friends list, each with a cover behind their name: Jesus throwing candy canes, a cat with a gift, and gifts',
              tl: 'Tatlong kaibigan sa listahan ng Mga Kaibigan, bawat isa may cover sa likod ng pangalan: si Hesus na naghahagis ng mga candy cane, pusang may dalang regalo, at mga regalo',
            },
          },
        ],
      },
    ],
  },
];

/** The updates someone can see, newest first: the ones out for everyone, and those whose release is out. */
export function updatesFor(released: readonly Release[] = []): Update[] {
  const out = (x: { needs?: Release; until?: Release }) => (!x.needs || released.includes(x.needs)) && !(x.until && released.includes(x.until));
  return [...WAITING, ...UPDATES]
    .filter(out)
    .sort((a, b) => b.date.localeCompare(a.date)) // the same day: as they're listed
    .map((u) => ({ ...u, sections: u.sections.filter(out) }));
}

export const LATEST_UPDATE = UPDATES[0].id;

// The updates opened in this browser, as a JSON list of ids: each is remembered on its own, so one
// whose release comes out late still opens, and so does a new one after it. Until December 8, 2026
// only the newest id was kept, which stood for everything listed after it.
const SEEN_KEY = 'rooted.updatesSeen';
const OLD_ORDER = [...WAITING, ...UPDATES].filter((u) => u.date <= '2026-12-05').map((u) => u.id);

function seenUpdates(): string[] {
  const kept = localStorage.getItem(SEEN_KEY);
  if (!kept) return [];
  if (!kept.startsWith('[')) return OLD_ORDER.includes(kept) ? OLD_ORDER.slice(OLD_ORDER.indexOf(kept)) : [];
  try {
    return JSON.parse(kept) as string[];
  } catch {
    return [];
  }
}

/** The newest update this person can see that hasn't been opened in this browser yet, or null. */
export function unseenUpdate(released: readonly Release[] = []): string | null {
  try {
    const seen = seenUpdates();
    return updatesFor(released).find((u) => !seen.includes(u.id))?.id ?? null;
  } catch {
    return null; // storage blocked: don't nag
  }
}

export function markUpdatesSeen(released: readonly Release[] = []) {
  try {
    const ids = updatesFor(released).map((u) => u.id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenUpdates(), ...ids])]));
  } catch {
    // private mode: it shows as new again next time
  }
}
