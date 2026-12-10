// REST API for clubs:
//   GET  /api/clubs       -> list all clubs (read from DynamoDB)
//   GET  /api/clubs/:id   -> one club
//   POST /api/clubs       -> add a club (written to DynamoDB)

const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { validateClub } = require('../validate');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const clubs = await db.listClubs();
    res.json({ count: clubs.length, clubs });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const club = await db.getClub(req.params.id);
    if (!club) return res.status(404).json({ error: 'Club not found.' });
    res.json(club);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { valid, errors, club } = validateClub(req.body);
    if (!valid) return res.status(400).json({ error: 'Validation failed.', errors });

    // Block duplicate names (case-insensitive) so the directory stays clean.
    const existing = await db.listClubs();
    const duplicate = existing.some(
      (c) => c.name.toLowerCase() === club.name.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        error: 'A club with this name already exists.',
        errors: { name: 'A club with this name already exists.' }
      });
    }

    const saved = await db.createClub({
      clubId: crypto.randomUUID(),
      ...club,
      createdAt: new Date().toISOString()
    });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
