import mongoose from 'mongoose';

const RoomMemberSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: 'Developer' },
    email: { type: String, default: '' },
    avatar: { type: String, default: '' },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const CodingRoomSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public'
    },
    inviteToken: {
      type: String,
      required: true,
      index: true
    },
    ownerId: {
      type: String,
      required: true
    },
    ownerName: {
      type: String,
      default: 'Developer'
    },
    ownerEmail: {
      type: String,
      default: ''
    },
    ownerAvatar: {
      type: String,
      default: ''
    },
    members: {
      type: [RoomMemberSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

const CodingRoom = mongoose.model('CodingRoom', CodingRoomSchema);
export default CodingRoom;
