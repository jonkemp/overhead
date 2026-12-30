import { createPubSub } from 'overhead-js';

type Team = 'Home' | 'Away';
type Events = {
  goal: { team: Team };
  reset: void;
};

const bus = createPubSub<Events>();
const score = { Home: 0, Away: 0 };
const opener = document.querySelector('#opener')!;

function watchFirstGoal() {
  opener.textContent = 'Waiting for the first goal';
  return bus.once('goal', ({ team }) => {
    opener.textContent = team + ' scored first';
  });
}

bus.subscribe('goal', ({ team }) => {
  document.getElementById(team)!.textContent = String(++score[team]);
});

bus.subscribe('reset', () => {
  score.Home = score.Away = 0;
  document.getElementById('Home')!.textContent = '0';
  document.getElementById('Away')!.textContent = '0';
  // A reset before kickoff must not stack first-goal listeners.
  cancelFirstGoal();
  cancelFirstGoal = watchFirstGoal();
});

let cancelFirstGoal = watchFirstGoal();
document
  .querySelector('#homeGoal')!
  .addEventListener('click', () => bus.publish('goal', { team: 'Home' }));
document
  .querySelector('#awayGoal')!
  .addEventListener('click', () => bus.publish('goal', { team: 'Away' }));
document
  .querySelector('#reset')!
  .addEventListener('click', () => bus.publish('reset'));
