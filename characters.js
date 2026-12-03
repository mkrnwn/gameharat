/**
 * Character Registry
 * ------------------
 * To add or replace a snake character:
 * 1. Drop the JPEG/PNG image into ./assets/characters/
 * 2. Add or edit an entry in the CHARACTERS array below.
 * 3. Adjust focalX / focalY (0.0 to 1.0) and zoom (>= 1.0) so the face sits
 *    cleanly inside the circular head crop.
 */
(function (global) {
  'use strict';

  const ns = (global.NeonSnake = global.NeonSnake || {});

  const CHARACTERS = [
    {
      id: 'char-1',
      name: 'Cap Vibes',
      tagline: 'Streetwear Chill',
      image: './assets/characters/char-1.jpg',
      focalX: 0.50,
      focalY: 0.30,
      zoom: 1.40,
      colors: {
        primary: '#38bdf8',
        secondary: '#2563eb',
        glow: 'rgba(56, 189, 248, 0.55)',
        accent: '#bae6fd'
      }
    },
    {
      id: 'char-2',
      name: 'Commander',
      tagline: 'Tactical Precision',
      image: './assets/characters/char-2.jpg',
      focalX: 0.50,
      focalY: 0.33,
      zoom: 1.42,
      colors: {
        primary: '#22c55e',
        secondary: '#15803d',
        glow: 'rgba(34, 197, 94, 0.55)',
        accent: '#fde047'
      }
    },
    {
      id: 'char-3',
      name: 'Walk & Smile',
      tagline: 'Easygoing Runner',
      image: './assets/characters/char-3.jpg',
      focalX: 0.51,
      focalY: 0.14,
      zoom: 2.15,
      colors: {
        primary: '#a855f7',
        secondary: '#6d28d9',
        glow: 'rgba(168, 85, 247, 0.55)',
        accent: '#e9d5ff'
      }
    },
    {
      id: 'char-4',
      name: 'Peekaboo',
      tagline: 'Mystery Phantom',
      image: './assets/characters/char-4.jpg',
      focalX: 0.48,
      focalY: 0.25,
      zoom: 1.60,
      colors: {
        primary: '#e2e8f0',
        secondary: '#64748b',
        glow: 'rgba(226, 232, 240, 0.5)',
        accent: '#38bdf8'
      }
    },
    {
      id: 'char-5',
      name: 'Pink Horns',
      tagline: 'Playful Chaos',
      image: './assets/characters/char-5.jpg',
      focalX: 0.49,
      focalY: 0.35,
      zoom: 1.45,
      colors: {
        primary: '#f43f5e',
        secondary: '#be123c',
        glow: 'rgba(244, 63, 94, 0.55)',
        accent: '#fda4af'
      }
    },
    {
      id: 'char-6',
      name: 'Sunny Joy',
      tagline: 'Bright Arcade Spirit',
      image: './assets/characters/char-6.jpg',
      focalX: 0.49,
      focalY: 0.33,
      zoom: 1.40,
      colors: {
        primary: '#fb7185',
        secondary: '#ec4899',
        glow: 'rgba(251, 113, 133, 0.55)',
        accent: '#fef08a'
      }
    },
    {
      id: 'char-7',
      name: 'Lion Roar',
      tagline: 'Fierce Striker',
      image: './assets/characters/char-7.jpg',
      focalX: 0.48,
      focalY: 0.36,
      zoom: 1.50,
      colors: {
        primary: '#f59e0b',
        secondary: '#d97706',
        glow: 'rgba(245, 158, 11, 0.55)',
        accent: '#fef3c7'
      }
    }
  ];

  function getCharacterById(id) {
    return CHARACTERS.find((char) => char.id === id) || CHARACTERS[0];
  }

  ns.CHARACTERS = CHARACTERS;
  ns.getCharacterById = getCharacterById;
})(window);
