// LA PAUSE DU COACHING (décision 384 du coach, 06/12/2026, confirmée le 07/12) : le coach écrit lui-même les semaines de ses coachés. En fin de semaine ils reçoivent
// le Hooper et un court questionnaire que le coach lit. Pour rétablir l'automatique : CTS_PAUSE_COACHES=non (Vercel).
export const coachesEnPause = (): boolean => process.env.CTS_PAUSE_COACHES?.trim().toLowerCase() !== 'non';
