const express = require('express');
const { getAuthorizationUrl, authCallbackMiddleware, authRefreshMiddleware, getUserProfile } = require('../services/aps.js');

const router = express.Router();

router.get('/api/auth/login', (req, res) => {
    res.redirect(getAuthorizationUrl());
});

router.get('/api/auth/logout', (req, res) => {
    req.session = null;
    res.redirect('/');
});

router.get('/api/auth/callback', authCallbackMiddleware, (req, res) => {
    res.redirect('/');
});

router.get('/api/auth/token', authRefreshMiddleware, (req, res) => {
    res.json(req.internalOAuthToken);
});

router.get('/api/auth/profile', authRefreshMiddleware, async (req, res, next) => {
    try {
        const profile = await getUserProfile(req.internalOAuthToken.access_token);
        res.json({ name: profile.name });
    } catch (err) {
        next(err);
    }
});

module.exports = router;