for (const [side, captain] of BobrsBalance.captains.entries()) {
  const portrait = document.getElementById('portrait' + side);
  portrait.src = captain.image;
  portrait.alt = 'Карточка капитана «' + captain.name + '»';
}
