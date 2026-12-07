const router = require('express').Router();
const productController = require('../controllers/productController');
const { protectAdmin } = require('../middleware/authMiddleware');
router.get('/', productController.getProducts);
router.post('/', protectAdmin, productController.createProduct);
router.patch('/:id', protectAdmin, productController.updateProductPrice);
router.delete('/:id', protectAdmin, productController.deleteProductEntry);
module.exports = router;
