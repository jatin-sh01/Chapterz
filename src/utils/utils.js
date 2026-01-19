// utils/paginate.js
 const paginate = async (model, query = {}, options = {}) => {
  const page = parseInt(options.page) > 0 ? parseInt(options.page) : 1;
  const limit = parseInt(options.limit) > 0 ? parseInt(options.limit) : 10;
  const sort = options.sort || { createdAt: -1 };

  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    model.find(query).sort(sort).skip(skip).limit(limit),
    model.countDocuments(query)
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1
    }
  };
};

export default paginate