import mongoose from "mongoose";

const weekDealSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "current" },
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    previousPrice: { type: Number, default: null },
    offerType: { type: String, enum: ["price", "bogo"], default: "price" },
    image: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const weekDealModel = mongoose.models.weekDeal || mongoose.model("weekDeal", weekDealSchema);

export default weekDealModel;
