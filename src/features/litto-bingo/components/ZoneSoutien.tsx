/* components/ZoneSoutien.tsx */

import { Trans } from '@lingui/react/macro';
import '../styles/ZoneSoutien.css';

export function ZoneSoutien() {
  return (
    <section className="page-bingo__soutien">
  <p>
    <Trans>
      💜 Merci d'avoir joué à Litto-Bingo !
    </Trans>
  </p>

  <p>
    <Trans>
      Ce projet est développé sur mon temps libre pour rendre la lecture plus
      amusante et motivante. <br/> Si vous avez apprécié cette expérience et souhaitez
      soutenir les futures améliorations, vous pouvez m'offrir un café.
    </Trans>
  </p>

  <a
    href="https://ko-fi.com/jackyroyer"
    target="_blank"
    rel="noopener noreferrer"
    className="page-bingo__bouton-kofi"
  >
    <Trans>☕ M'offrir un café sur Ko-fi</Trans>
  </a>
</section>

  );
}
