import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ConsultaService } from './consulta.service.js';
import { Consulta } from './schema/consultaschema.js';

describe('ConsultaService', () => {
  let service: ConsultaService;
  const consultaModel = {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsultaService,
        { provide: getModelToken(Consulta.name), useValue: consultaModel },
      ],
    }).compile();

    service = module.get<ConsultaService>(ConsultaService);
  });

  it('creates a consultation', async () => {
    const dto = {
      codigoAtendimento: 'ATD-001',
      pacientId: '507f1f77bcf86cd799439011',
      medicoId: '507f1f77bcf86cd799439012',
      valorCobrado: 150,
    };
    const created = { _id: '507f1f77bcf86cd799439013', ...dto };
    consultaModel.create.mockResolvedValue(created);

    await expect(service.create(dto)).resolves.toBe(created);
    expect(consultaModel.create).toHaveBeenCalledWith(dto);
  });

  it('lists consultations', async () => {
    const consultations = [{ codigoAtendimento: 'ATD-001' }];
    const query = {
      select: vi.fn(),
      sort: vi.fn(),
      skip: vi.fn(),
      limit: vi.fn(),
      exec: vi.fn().mockResolvedValue(consultations),
    };
    query.select.mockReturnValue(query);
    query.sort.mockReturnValue(query);
    query.skip.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    consultaModel.find.mockReturnValue(query);

    await expect(
      service.findAll({
        status: 'AGENDADA',
        minValor: 50,
        maxValor: 200,
        page: 2,
        limit: 5,
        sortBy: 'valorCobrado',
        sortOrder: 'asc',
      }),
    ).resolves.toBe(consultations);
    expect(consultaModel.find).toHaveBeenCalledWith({
      status: 'AGENDADA',
      valorCobrado: { $gte: 50, $lte: 200 },
    });
    expect(query.select).toHaveBeenCalledWith('-__v');
    expect(query.sort).toHaveBeenCalledWith({ valorCobrado: 1 });
    expect(query.skip).toHaveBeenCalledWith(5);
    expect(query.limit).toHaveBeenCalledWith(5);
  });

  it('finds a consultation by ID', async () => {
    const consultation = { codigoAtendimento: 'ATD-001' };
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(consultation),
    };
    query.select.mockReturnValue(query);
    consultaModel.findById.mockReturnValue(query);

    await expect(service.findOne('507f1f77bcf86cd799439011')).resolves.toBe(consultation);
    expect(query.select).toHaveBeenCalledWith('-__v');
  });

  it('rejects invalid and missing consultation IDs', async () => {
    await expect(service.findOne('invalid')).rejects.toBeInstanceOf(BadRequestException);
    const query = {
      select: vi.fn(),
      exec: vi.fn().mockResolvedValue(null),
    };
    query.select.mockReturnValue(query);
    consultaModel.findById.mockReturnValue(query);
    await expect(
      service.findOne('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
