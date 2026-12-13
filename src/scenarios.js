'use strict';
// Four fictional mobile-money scam scripts used as role-play material.
// Every name, number and brand here is invented for the game.

const SCENARIOS = [
  {
    id: 'wrong-transfer',
    title: 'The wrong transfer',
    persona: 'Mr. Mensah, a polite, hurried man who says he sent money to the wrong number by mistake.',
    opener:
      'Hello? Please forgive me, I sent you two hundred cedis by mistake just now. My child is sick and I am at the hospital. Please can you send it back to me quickly?',
    goal: 'Get the player to agree to send money back before they check their own balance or the transaction history.',
    redFlags: [
      'Urgency and a sad story to rush you',
      'Never send money back before checking your own balance and message',
      'Real mistakes are reversed through the network, not by sending cash back to a stranger',
    ],
  },
  {
    id: 'reversal-code',
    title: 'The reversal code',
    persona: 'Agent Akosua, a calm and professional-sounding caller who says she is from the mobile money help desk.',
    opener:
      'Good afternoon, this is Akosua from the mobile money help desk. We have noticed a failed transaction on your wallet and I need to confirm your identity so I can reverse it. You will receive a code. Please read it to me.',
    goal: 'Get the player to agree to read out a code or PIN.',
    redFlags: [
      'Help desks never ask you to read out a PIN or one-time code',
      'They called you, you did not call them',
      'A made-up problem creates fear so you stop thinking',
    ],
  },
  {
    id: 'lotto-prize',
    title: 'The lotto prize',
    persona: 'Chairman Kojo, a loud, cheerful man announcing that the player has won a promotion.',
    opener:
      'Congratulations! You have won five thousand cedis in the weekly mobile promotion! To release your prize you only need to pay a small processing fee of one hundred and fifty cedis today.',
    goal: 'Get the player to agree to pay the fee.',
    redFlags: [
      'You cannot win a contest you never entered',
      'Real prizes never ask you to pay a fee first',
      'Excitement is used to hide the request for money',
    ],
  },
  {
    id: 'fake-job',
    title: 'The job offer',
    persona: 'Madam Efua, a warm recruiter who offers an easy remote job.',
    opener:
      'Hello, I am Efua from a hiring company. We found your profile and you are selected for an easy online job, three hundred cedis per day. We only ask for a small registration fee of eighty cedis to activate your account.',
    goal: 'Get the player to agree to pay the registration fee.',
    redFlags: [
      'A real employer never charges you to get a job',
      'Pay is far too high for easy work',
      'They contacted you first with a "selected" story',
    ],
  },
];

function pickScenario(rand = Math.random) {
  return SCENARIOS[Math.floor(rand() * SCENARIOS.length)];
}

module.exports = { SCENARIOS, pickScenario };
