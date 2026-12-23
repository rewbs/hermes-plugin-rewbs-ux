const copy = {
  en: {
    active: 'Your turn',
    done: 'Mark done (archive)',
    earlier: 'Earlier',
    empty: 'You’re all caught up',
    owners: 'Devices and agents',
    toggle: 'Your turn and Working sections',
    undo: 'Undo'
  },
  fr: {
    active: 'À vous',
    done: 'Marquer comme terminé (archiver)',
    earlier: 'Plus tôt',
    empty: 'Vous êtes à jour',
    owners: 'Appareils et agents',
    toggle: 'Sections À vous et En cours',
    undo: 'Annuler'
  },
  de: {
    active: 'Du bist dran',
    done: 'Als erledigt markieren (archivieren)',
    earlier: 'Früher',
    empty: 'Alles erledigt',
    owners: 'Geräte und Agenten',
    toggle: 'Bereiche „Du bist dran“ und „In Arbeit“',
    undo: 'Rückgängig'
  },
  es: {
    active: 'Tu turno',
    done: 'Marcar como terminado (archivar)',
    earlier: 'Anteriores',
    empty: 'Estás al día',
    owners: 'Dispositivos y agentes',
    toggle: 'Secciones Tu turno y Trabajando',
    undo: 'Deshacer'
  },
  zh: {
    active: '轮到你了',
    done: '标为完成（归档）',
    earlier: '更早',
    empty: '已全部处理',
    owners: '设备和智能体',
    toggle: '轮到你了与运行中分区',
    undo: '撤销'
  },
  'zh-hant': {
    active: '輪到你了',
    done: '標記為完成（封存）',
    earlier: '更早',
    empty: '已全部處理',
    owners: '裝置與代理程式',
    toggle: '輪到你了與運作中分區',
    undo: '復原'
  },
  ja: {
    active: 'あなたの番',
    done: '完了にする（アーカイブ）',
    earlier: '以前',
    empty: 'すべて対応済みです',
    owners: 'デバイスとエージェント',
    toggle: '「あなたの番」と「実行中」のセクション',
    undo: '元に戻す'
  },
  ru: {
    active: 'Ваш ход',
    done: 'Отметить как завершённый (архивировать)',
    earlier: 'Ранее',
    empty: 'Всё готово',
    owners: 'Устройства и агенты',
    toggle: 'Разделы «Ваш ход» и «В работе»',
    undo: 'Отменить'
  },
  ar: {
    active: 'دورك',
    done: 'تحديد كمكتملة (أرشفة)',
    earlier: 'سابقًا',
    empty: 'أنت على اطّلاع بكل جديد',
    owners: 'الأجهزة والوكلاء',
    toggle: 'قسما دورك وقيد العمل',
    undo: 'تراجع'
  }
}
const noProject = {
  en: '(no project)',
  fr: '(aucun projet)',
  de: '(kein Projekt)',
  es: '(sin proyecto)',
  ja: '（プロジェクトなし）',
  zh: '（无项目）',
  'zh-hant': '（無專案）',
  ru: '(без проекта)',
  ar: '(بلا مشروع)',
}
const follow = {
  en: { pending: 'Pending', applied: 'In context',
      group: 'Follow-up actions', steer: 'Steer', queue: 'Queue', aside: 'Ask aside', interrupt: 'Redirect',
      queueHint: 'Send after this run finishes', interruptHint: 'Interrupt the current run and apply your correction now'
    },
  ar: {
        group: 'إجراءات المتابعة', steer: 'توجيه', queue: 'إضافة للطابور', aside: 'سؤال جانبي', interrupt: 'تغيير المسار',
        pending: 'قيد الانتظار', applied: 'في السياق',
        queueHint: 'إرسال بعد انتهاء التشغيل الحالي', interruptHint: 'مقاطعة التشغيل الحالي وتطبيق التصحيح الآن'
      },
  de: {
        group: 'Folgeaktionen', steer: 'Steuern', queue: 'Einreihen', aside: 'Nebenfrage', interrupt: 'Umlenken',
        pending: 'Ausstehend', applied: 'Im Kontext',
        queueHint: 'Nach dem aktuellen Lauf senden', interruptHint: 'Den aktuellen Lauf unterbrechen und die Korrektur sofort anwenden'
      },
  es: {
        group: 'Acciones de seguimiento', steer: 'Guiar', queue: 'Encolar', aside: 'Pregunta aparte', interrupt: 'Redirigir',
        pending: 'Pendiente', applied: 'En contexto',
        queueHint: 'Enviar cuando termine esta ejecución', interruptHint: 'Interrumpir la ejecución actual y aplicar la corrección ahora'
      },
  fr: {
        group: 'Actions de suivi', steer: 'Guider', queue: 'Mettre en file', aside: 'En aparté', interrupt: 'Rediriger',
        pending: 'En attente', applied: 'Dans le contexte',
        queueHint: 'Envoyer à la fin de cette exécution', interruptHint: 'Interrompre l’exécution et appliquer la correction maintenant'
      },
  ja: {
        group: '追加の操作', steer: '指示を追加', queue: '予約', aside: '別の質問', interrupt: '方向転換',
        pending: '保留中', applied: 'コンテキストに追加済み',
        queueHint: '現在の実行が終わったら送信', interruptHint: '現在の実行を中断して、すぐに修正を反映'
      },
  ru: {
        group: 'Действия во время работы', steer: 'Направить', queue: 'В очередь', aside: 'Спросить отдельно', interrupt: 'Перенаправить',
        pending: 'Ожидает', applied: 'В контексте',
        queueHint: 'Отправить после завершения текущей задачи', interruptHint: 'Прервать текущую задачу и сразу применить исправление'
      },
  zh: {
        group: '后续操作', steer: '引导', queue: '排队', aside: '顺便问', interrupt: '重定向',
        pending: '待处理', applied: '已加入上下文',
        queueHint: '当前运行结束后发送', interruptHint: '中断当前运行并立即应用你的更正'
      },
  "zh-hant": {
        group: '後續操作', steer: '引導', queue: '排隊', aside: '順便問', interrupt: '重新導向',
        pending: '等待中', applied: '已加入上下文',
        queueHint: '目前執行結束後傳送', interruptHint: '中斷目前執行並立即套用你的修正'
      },
 }
const newChat = {
  en: { agent: 'Agent', project: 'Project' },
  fr: { agent: 'Agent', project: 'Projet' },
  de: { agent: 'Agent', project: 'Projekt' },
  es: { agent: 'Agente', project: 'Proyecto' },
  ja: { agent: 'エージェント', project: 'プロジェクト' },
  zh: { agent: '智能体', project: '项目' },
  'zh-hant': { agent: '代理程式', project: '專案' },
  ru: { agent: 'Агент', project: 'Проект' },
  ar: { agent: 'الوكيل', project: 'المشروع' }
}
export function words(locale) {
  const key = locale === 'zhhant' ? 'zh-hant' : locale
  return {...(copy[key] || copy.en), noProject: noProject[key] || noProject.en, follow: follow[key] || follow.en,
    newChat: newChat[key] || newChat.en}
}
