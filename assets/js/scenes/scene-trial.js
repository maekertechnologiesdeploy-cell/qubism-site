/**
 * The switch between a scene's video and its live demo, for the panels that
 * hold one ([data-scene-trial]: the encrypted tally, the threshold key, the
 * tamper-evident record and the hashing demo). The video shows first; "Try
 * it yourself" swaps it for the demo, and "Watch the video" swaps back and
 * plays the video from the start.
 *
 * The demo inside starts itself (demos/start-demos.js) the first time it
 * comes into view, so it costs nothing until the visitor opens it.
 */

const TRYING_CLASS = 'is-trying';
const TRY_LABEL = 'Try it yourself';
const WATCH_LABEL = 'Watch the video';

/**
 * Adds the switch to a panel's controls.
 * @returns {{showVideo: () => void, showTrial: () => void} | null}  null when the panel has no demo.
 */
export function addTrialSwitch({ panel, player }) {
  const trial = panel.querySelector('[data-scene-trial]');
  const controls = panel.querySelector('[data-scene-controls]');
  if (!trial || !controls) {
    return null;
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button scene__trial-switch';
  controls.append(button);

  const trialSwitch = {
    showVideo() {
      panel.classList.remove(TRYING_CLASS);
      button.textContent = TRY_LABEL;
    },
    showTrial() {
      player?.stop();
      panel.classList.add(TRYING_CLASS);
      button.textContent = WATCH_LABEL;
    },
  };
  button.addEventListener('click', () => {
    if (panel.classList.contains(TRYING_CLASS)) {
      trialSwitch.showVideo();
      player?.play();
    } else {
      trialSwitch.showTrial();
    }
  });
  trialSwitch.showVideo();
  return trialSwitch;
}
