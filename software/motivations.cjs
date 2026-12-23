// One line per day. After the 30th day the same lines start again.
const lines = [
  "Start with one call you have been putting off.",
  "A clear answer today earns a confident buyer tomorrow.",
  "Follow up. Most good deals need more than one conversation.",
  "Know your plot well enough to explain it without a brochure.",
  "Listen first, then suggest the plot that fits.",
  "Honest information is the fastest way to build trust.",
  "Small steps every day add up to a strong month.",
  "Every site visit is a chance to remove one doubt.",
  "Be on time. Buyers notice it before anything else.",
  "A polite no today can become a yes later. Stay in touch.",
  "Write down what the customer said while you still remember it.",
  "Promise only what you can deliver, then deliver it.",
  "One well-prepared meeting beats three rushed ones.",
  "Your next sale may come from a happy old customer.",
  "Ask what matters to the family, not only the budget.",
  "Rejection is information. Use it on the next visit.",
  "Keep your paperwork clean and your buyer stays calm.",
  "Patience closes deals that pressure loses.",
  "Set today's target before you leave home.",
  "Learn one new thing about your project today.",
  "Return the missed call. It may be the one.",
  "Consistency matters more than a single big day.",
  "Treat a first-time buyer's questions with care.",
  "Show up with energy. People buy from people they enjoy meeting.",
  "Finish today's follow-ups before planning tomorrow's.",
  "A referral is earned by how you treat people after the sale.",
  "Stay curious about why a buyer is hesitating.",
  "Good work done quietly still gets noticed.",
  "Help someone on your team. Teams sell more together.",
  "Close the month strong: check every open lead once more.",
];

function motivation(day) {
  const index = ((Math.floor(Date.parse(day + "T00:00:00Z") / 86400000) % lines.length) + lines.length) % lines.length;
  return { day:index + 1, of:lines.length, text:lines[index] };
}

module.exports = { motivation };
