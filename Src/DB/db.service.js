export const create = async ({ model, data = {} } = {}) => {
    return await model.create(data);
};

export const insertMany = async ({ model, data = [] } = {}) => {
    return await model.insertMany(data);
};

export const find = async ({
    model,
    filter = {},
    select = "",
    populate = [],
    skip = 0,
    limit = 0,
    sort = { createdAt: -1 },
} = {}) => {
    let query = model.find(filter).select(select).populate(populate).sort(sort);
    if (skip > 0) query = query.skip(skip);
    if (limit > 0) query = query.limit(limit);
    return await query;
};

export const findOne = async ({
    model,
    filter = {},
    select = "",
    populate = [],
} = {}) => {
    return await model.findOne(filter).select(select).populate(populate);
};

export const findById = async ({
    model,
    id,
    select = "",
    populate = [],
} = {}) => {
    return await model.findById(id).select(select).populate(populate);
};

export const findOneAndUpdate = async ({
    model,
    filter = {},
    data = {},
    options = { returnDocument: "after", runValidators: true },
    select = "",
    populate = [],
} = {}) => {
    return await model
        .findOneAndUpdate(filter, data, options)
        .select(select)
        .populate(populate);
};

export const findByIdAndUpdate = async ({
    model,
    id,
    data = {},
    options = { returnDocument: "after", runValidators: true },
    select = "",
    populate = [],
} = {}) => {
    return await model
        .findByIdAndUpdate(id, data, options)
        .select(select)
        .populate(populate);
};

export const updateOne = async ({
    model,
    filter = {},
    data = {},
    options = {},
} = {}) => {
    return await model.updateOne(filter, data, options);
};

export const updateMany = async ({
    model,
    filter = {},
    data = {},
    options = {},
} = {}) => {
    return await model.updateMany(filter, data, options);
};

export const findOneAndDelete = async ({
    model,
    filter = {},
    select = "",
} = {}) => {
    return await model.findOneAndDelete(filter).select(select);
};

export const findByIdAndDelete = async ({
    model,
    id,
    select = "",
} = {}) => {
    return await model.findByIdAndDelete(id).select(select);
};

export const deleteOne = async ({ model, filter = {} } = {}) => {
    return await model.deleteOne(filter);
};

export const deleteMany = async ({ model, filter = {} } = {}) => {
    return await model.deleteMany(filter);
};

export const countDocuments = async ({ model, filter = {} } = {}) => {
    return await model.countDocuments(filter);
};
