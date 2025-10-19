import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const {
      title,
      category,
      minPrice,
      maxPrice,
      fields,
      limit = 100,
      sort = '-createdAt' 
    } = req.query;

    const filter = {};
    if (title) {
      filter.title = { $regex: String(title), $options: 'i' };
    }
    if (category) {
      filter.category = String(category);
    }
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    let projection = undefined;
    if (fields) {
      projection = {};
      String(fields)
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .forEach(f => (projection[f] = 1));
    }

    let sortObj = undefined;
    if (sort) {
      sortObj = {};
      String(sort)
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .forEach(f => {
          if (f.startsWith('-')) sortObj[f.slice(1)] = -1;
          else sortObj[f] = 1;
        });
    }

    const docs = await Item.find(filter, projection)
      .sort(sortObj)
      .limit(Math.min(Number(limit) || 100, 200)) 
      .lean();

    res.render('ejs/items.ejs', { title: 'Список товарів', items: docs });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, price, category } = req.body || {};
    if (!title) {
      return res.status(400).json({ error: 'Поле "title" є обовʼязковим' });
    }
    const created = await Item.create({
      title: String(title),
      price: price != null ? Number(price) : undefined,
      category: category || undefined
    });
    res.status(201).json({ acknowledged: true, insertedId: created._id, doc: created });
  } catch (err) {
    next(err);
  }
});

router.post('/bulk', async (req, res, next) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Очікується масив "items" з обʼєктами' });
    }
    const docs = await Item.insertMany(items, { ordered: false });
    res.status(201).json({ acknowledged: true, insertedCount: docs.length, docs });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Некоректний id' });

    const update = { ...req.body };
    delete update._id;

    const result = await Item.updateOne({ _id: id }, { $set: update });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/', async (req, res, next) => {
  try {
    const { filter, update } = req.body || {};
    if (!filter || !update) {
      return res.status(400).json({ error: 'Потрібні "filter" і "update"' });
    }
    const result = await Item.updateMany(filter, { $set: update });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Некоректний id' });

    const replacement = { ...req.body };
    delete replacement._id;

    const result = await Item.replaceOne({ _id: id }, replacement);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Некоректний id' });

    const result = await Item.deleteOne({ _id: id });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    const { filter } = req.body || {};
    if (!filter) return res.status(400).json({ error: 'Потрібен "filter"' });

    const result = await Item.deleteMany(filter);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/new', (req, res) => {
  res.render('ejs/item-new.ejs', { title: 'Додати товар' });
});

router.post('/create', async (req, res, next) => {
  try {
    const { title, price, category } = req.body || {};
    if (!title) {
      return res.status(400).send('Поле "title" є обовʼязковим');
    }
    await Item.create({
      title: String(title),
      price: price != null ? Number(price) : undefined,
      category: category || undefined
    });
    res.redirect('/items');
  } catch (err) {
    next(err);
  }
});

router.get('/cursor-ndjson', async (req, res, next) => {
  try {
    const { title, category, minPrice, maxPrice, batch } = req.query || {};

    const filter = {};
    if (title) filter.title = { $regex: String(title), $options: 'i' };
    if (category) filter.category = String(category);
    if (minPrice != null || maxPrice != null) {
      filter.price = {};
      if (minPrice != null) filter.price.$gte = Number(minPrice);
      if (maxPrice != null) filter.price.$lte = Number(maxPrice);
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');

    const cursor = Item.find(filter)
      .sort({ _id: 1 })
      .cursor({ batchSize: batch ? Number(batch) : 200 });

    for await (const doc of cursor) {
      res.write(JSON.stringify(doc) + '\n');
    }
    res.end();
  } catch (err) {
    next(err);
  }
});

router.get('/cursor-page', async (req, res, next) => {
  try {
    const { limit = 50, after, title, category, minPrice, maxPrice } = req.query || {};

    const filter = {};
    if (title) filter.title = { $regex: String(title), $options: 'i' };
    if (category) filter.category = String(category);
    if (minPrice != null || maxPrice != null) {
      filter.price = {};
      if (minPrice != null) filter.price.$gte = Number(minPrice);
      if (maxPrice != null) filter.price.$lte = Number(maxPrice);
    }
    if (after) {
      filter._id = { $gt: new mongoose.Types.ObjectId(String(after)) };
    }

    const pageLimit = Math.min(Math.max(Number(limit), 1), 500);

    const docs = await Item.find(filter)
      .sort({ _id: 1 })
      .limit(pageLimit + 1) 
      .lean();

    let nextCursor = null;
    if (docs.length > pageLimit) {
      const last = docs[pageLimit - 1];
      nextCursor = String(last._id);
      docs.splice(pageLimit);
    }

    res.json({
      count: docs.length,
      nextCursor,
      data: docs
    });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const { title, category, minPrice, maxPrice } = req.query || {};

    const match = {};
    if (title) match.title = { $regex: String(title), $options: 'i' };
    if (category) match.category = String(category);
    if (minPrice != null || maxPrice != null) {
      match.price = {};
      if (minPrice != null) match.price.$gte = Number(minPrice);
      if (maxPrice != null) match.price.$lte = Number(maxPrice);
    }

    const pipeline = [
      { $match: match },
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                totalItems: { $sum: 1 },
                avgPrice: { $avg: '$price' },
                minPrice: { $min: '$price' },
                maxPrice: { $max: '$price' },
                categoriesSet: { $addToSet: '$category' }
              }
            },
            {
              $project: {
                _id: 0,
                totalItems: 1,
                avgPrice: { $ifNull: ['$avgPrice', 0] },
                minPrice: { $ifNull: ['$minPrice', 0] },
                maxPrice: { $ifNull: ['$maxPrice', 0] },
                uniqueCategories: { $size: '$categoriesSet' }
              }
            }
          ],
          byCategory: [
            {
              $group: {
                _id: '$category',
                count: { $sum: 1 },
                avgPrice: { $avg: '$price' },
                minPrice: { $min: '$price' },
                maxPrice: { $max: '$price' }
              }
            },
            { $sort: { count: -1, _id: 1 } }
          ]
        }
      }
    ];

    const [resArr] = await Item.aggregate(pipeline);
    const overall = (resArr.overall && resArr.overall[0]) || {
      totalItems: 0, avgPrice: 0, minPrice: 0, maxPrice: 0, uniqueCategories: 0
    };

    res.json({
      filter: match,
      overall,
      byCategory: resArr.byCategory || []
    });
  } catch (err) {
    next(err);
  }
});

export default router;
