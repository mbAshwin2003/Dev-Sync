import mongoose from 'mongoose';
import Project from '../models/Project.js';

const STARTER_MEMORY_PROJECTS = [
  {
    _id: 'mock-proj-1',
    title: 'AI Code Companion',
    description: 'Developing an open-source extension that uses machine learning to write code tests automatically for React applications.',
    skillsRequired: ['React', 'TypeScript', 'Node.js', 'LLMs', 'VS Code API'],
    status: 'searching',
    owner: { _id: 'mock-dev-2', name: 'Sarah Connor', email: 'sarah@cyberdyne.io', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&h=80&q=80' },
    members: []
  },
  {
    _id: 'mock-proj-2',
    title: 'Decentralized Freelance Platform',
    description: 'A Web3 project matching clients with freelancers with smart contract-based payments and escrow mechanisms.',
    skillsRequired: ['Solidity', 'Ethereum', 'React', 'Ethers.js'],
    status: 'active',
    owner: { _id: 'mock-dev-3', name: 'Vitalik Nakamoto', email: 'vitalik@ethereum.org', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&h=80&q=80' },
    members: []
  },
  {
    _id: 'mock-proj-3',
    title: 'Greenhouse Automation Client',
    description: 'An IoT dashboard built to monitor soil moisture, temperature, and automation controls for hobby farmers.',
    skillsRequired: ['React', 'Python', 'MQTT', 'Raspberry Pi'],
    status: 'searching',
    owner: { _id: 'mock-dev-4', name: 'Marcus Miller', email: 'marcus@miller-iot.com', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&h=80&q=80' },
    members: []
  }
];

const memoryProjects = [...STARTER_MEMORY_PROJECTS];
const isDbConnected = () => mongoose.connection.readyState === 1;

export const findMemoryProjectById = (projectId) => {
  return memoryProjects.find((p) => String(p._id) === String(projectId)) || null;
};

export const addMemberToMemoryProject = (projectId, member) => {
  const proj = findMemoryProjectById(projectId);
  if (!proj || !member) return;
  if (!Array.isArray(proj.members)) proj.members = [];
  const memberId = String(member.id || member._id || '');
  const memberEmail = String(member.email || '').toLowerCase();
  const exists = proj.members.some((m) => {
    const mId = String(m?._id || m?.id || m || '');
    const mEmail = String(m?.email || '').toLowerCase();
    return (memberId && mId === memberId) || (memberEmail && mEmail === memberEmail);
  });
  if (!exists) {
    proj.members.push({
      _id: memberId,
      name: member.name || 'Member',
      email: member.email || '',
      avatar: member.avatar || ''
    });
  }
};

export const createProject = async (req, res) => {
  const { title, description, skillsRequired } = req.body;
  const parsedSkills = Array.isArray(skillsRequired)
    ? skillsRequired
    : String(skillsRequired || '').split(',').map((s) => s.trim()).filter(Boolean);

  try {
    if (!isDbConnected()) {
      const memProj = {
        _id: `proj-${Date.now()}`,
        title,
        description,
        skillsRequired: parsedSkills,
        status: 'searching',
        owner: {
          _id: String(req.user?._id || req.user?.id || 'local-user'),
          name: req.user?.name || 'Developer',
          email: req.user?.email || '',
          avatar: req.user?.avatar || ''
        },
        members: [
          {
            _id: String(req.user?._id || req.user?.id || 'local-user'),
            name: req.user?.name || 'Developer',
            email: req.user?.email || '',
            avatar: req.user?.avatar || ''
          }
        ],
        createdAt: new Date().toISOString()
      };
      memoryProjects.unshift(memProj);
      return res.status(201).json(memProj);
    }

    const project = await Project.create({
      title,
      description,
      skillsRequired: parsedSkills,
      owner: req.user._id,
      members: [req.user._id]
    });
    const populated = await Project.findById(project._id)
      .populate('owner', 'name email avatar bio')
      .populate('members', 'name email avatar bio');
    res.status(201).json(populated || project);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllProjects = async (req, res) => {
  try {
    const { skills, search } = req.query;

    if (!isDbConnected()) {
      let filtered = [...memoryProjects];
      if (skills) {
        const skillsArray = skills.split(',').map((s) => s.trim().toLowerCase());
        filtered = filtered.filter((p) =>
          p.skillsRequired.some((s) => skillsArray.includes(s.toLowerCase()))
        );
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
        );
      }
      return res.status(200).json(filtered);
    }

    let query = {};

    if (skills) {
      const skillsArray = skills.split(',').map(s => s.trim());
      query.skillsRequired = { $in: skillsArray.map(s => new RegExp(s, 'i')) };
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const projects = await Project.find(query)
      .sort({ createdAt: -1 })
      .populate('owner', 'name email avatar bio')
      .populate('members', 'name email avatar bio');
    res.status(200).json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProjectById = async (req, res) => {
  try {
    if (!isDbConnected() || !mongoose.Types.ObjectId.isValid(req.params.id)) {
      const memProj = memoryProjects.find((p) => String(p._id) === String(req.params.id));
      if (!memProj) {
        return res.status(404).json({ message: 'Project not found' });
      }
      return res.status(200).json(memProj);
    }

    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email avatar bio')
      .populate('members', 'name email avatar bio');
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    res.status(200).json(project);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateProject = async (req, res) => {
  try {
    const { title, description, skillsRequired, status } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (project.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this project' });
    }

    if (title) project.title = title;
    if (description) project.description = description;
    if (skillsRequired) {
      project.skillsRequired = Array.isArray(skillsRequired) ? skillsRequired : skillsRequired.split(',').map(s => s.trim());
    }
    if (status) project.status = status;

    const updatedProject = await project.save();
    res.status(200).json(updatedProject);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (project.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this project' });
    }

    await Project.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Project deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const joinProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if already a member
    if (project.members.includes(req.user._id)) {
      return res.status(400).json({ message: 'You are already a member of this project' });
    }

    project.members.push(req.user._id);
    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate('owner', 'name email avatar bio')
      .populate('members', 'name email avatar bio');

    res.status(200).json(updatedProject);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
