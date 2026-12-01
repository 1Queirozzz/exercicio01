import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ConsultaService } from './consulta.service.js';
import { Consulta } from './schema/consultaschema.js';
import { Paciente } from '../paciente/schema/pacienteschema.js';

describe('ConsultaService', () => {
  let service: ConsultaService;
  const consultaModel = {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };
  const pacienteModel = {
    findByIdAndUpdate: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsultaService,
        { provide: getModelToken(Consulta.name), useValue: consultaModel },
        { provide: getModelToken(Paciente.name), useValue: pacienteModel },
      ],
    }).compile();

    service = module.get<ConsultaService>(ConsultaService);
  });

  it('creates a consultation', async () => {
    const dto = {
      codigoAtendimento: 'ATD-001',
      pacienteId: '507f1f77bcf86cd799439011',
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
        status: 'Agendada',
        minValor: 50,
        maxValor: 200,
        page: 2,
        limit: 5,
        sortBy: 'valorCobrado',
        sortOrder: 'asc',
      }),
    ).resolves.toBe(consultations);
    expect(consultaModel.find).toHaveBeenCalledWith({
      status: 'Agendada',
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

  it('updates a consultation and runs schema validators', async () => {
    const consultation = { observacoesMedicas: 'Retorno' };
    const query = { exec: vi.fn().mockResolvedValue(consultation) };
    consultaModel.findByIdAndUpdate.mockReturnValue(query);

    await expect(
      service.update('507f1f77bcf86cd799439011', {
        observacoesMedicas: 'Retorno',
      }),
    ).resolves.toBe(consultation);
    expect(consultaModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $set: { observacoesMedicas: 'Retorno' } },
      { new: true, runValidators: true },
    );
  });

  it('finalizes an appointment and increments the linked patient history', async () => {
    const appointment = {
      status: 'Agendada',
      pacienteId: '507f1f77bcf86cd799439012',
    };
    const finalizedAppointment = {
      ...appointment,
      status: 'Realizada',
      observacoesMedicas: 'Retorno agendado',
    };
    const findQuery = { exec: vi.fn().mockResolvedValue(appointment) };
    const finalizeQuery = {
      exec: vi.fn().mockResolvedValue(finalizedAppointment),
    };
    const patientUpdateQuery = { exec: vi.fn().mockResolvedValue({}) };
    consultaModel.findById.mockReturnValue(findQuery);
    consultaModel.findOneAndUpdate.mockReturnValue(finalizeQuery);
    pacienteModel.findByIdAndUpdate.mockReturnValue(patientUpdateQuery);

    await expect(
      service.finalizar('507f1f77bcf86cd799439011', {
        observacoesMedicas: 'Retorno agendado',
      }),
    ).resolves.toBe(finalizedAppointment);
    expect(consultaModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: '507f1f77bcf86cd799439011', status: 'Agendada' },
      {
        $set: {
          status: 'Realizada',
          observacoesMedicas: 'Retorno agendado',
        },
      },
      { new: true, runValidators: true },
    );
    expect(pacienteModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439012',
      { $inc: { totalConsultasRealizadas: 1 } },
    );
  });

  it('rejects finalizing a consultation that is not scheduled', async () => {
    const findQuery = {
      exec: vi.fn().mockResolvedValue({ status: 'Cancelada' }),
    };
    consultaModel.findById.mockReturnValue(findQuery);

    await expect(
      service.finalizar('507f1f77bcf86cd799439011'),
    ).rejects.toThrow('Apenas consultas agendadas podem ser finalizadas');
    expect(consultaModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(pacienteModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('returns not found when finalizing a missing consultation', async () => {
    const findQuery = { exec: vi.fn().mockResolvedValue(null) };
    consultaModel.findById.mockReturnValue(findQuery);

    await expect(
      service.finalizar('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('cancels a consultation and records its deletion timestamp', async () => {
    const consultation = { status: 'Agendada' };
    const cancelled = { status: 'Cancelada', deletedAt: new Date() };
    const findQuery = { exec: vi.fn().mockResolvedValue(consultation) };
    const cancelQuery = { exec: vi.fn().mockResolvedValue(cancelled) };
    consultaModel.findById.mockReturnValue(findQuery);
    consultaModel.findOneAndUpdate.mockReturnValue(cancelQuery);

    await expect(
      service.cancelar('507f1f77bcf86cd799439011'),
    ).resolves.toBe(cancelled);
    expect(consultaModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        _id: '507f1f77bcf86cd799439011',
        status: { $ne: 'Realizada' },
      },
      { $set: { status: 'Cancelada', deletedAt: expect.any(Date) } },
      { new: true, runValidators: true },
    );
  });

  it('rejects cancelling a finalized consultation', async () => {
    const findQuery = {
      exec: vi.fn().mockResolvedValue({ status: 'Realizada' }),
    };
    consultaModel.findById.mockReturnValue(findQuery);

    await expect(
      service.cancelar('507f1f77bcf86cd799439011'),
    ).rejects.toThrow(
      'Não é possível cancelar um atendimento já finalizado',
    );
    expect(consultaModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('returns not found when cancelling a missing consultation', async () => {
    const findQuery = { exec: vi.fn().mockResolvedValue(null) };
    consultaModel.findById.mockReturnValue(findQuery);

    await expect(
      service.cancelar('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('hard-deletes a cancelled consultation', async () => {
    const consultationQuery = {
      exec: vi.fn().mockResolvedValue({ status: 'Cancelada' }),
    };
    const deleteQuery = { exec: vi.fn().mockResolvedValue({}) };
    consultaModel.findById.mockReturnValue(consultationQuery);
    consultaModel.findByIdAndDelete.mockReturnValue(deleteQuery);

    await expect(
      service.remove('507f1f77bcf86cd799439011'),
    ).resolves.toBeUndefined();
    expect(consultaModel.findByIdAndDelete).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
    );
  });

  it.each(['Agendada', 'Realizada'])(
    'rejects hard-deleting a consultation with status %s',
    async (status) => {
      consultaModel.findById.mockReturnValue({
        exec: vi.fn().mockResolvedValue({ status }),
      });

      await expect(
        service.remove('507f1f77bcf86cd799439011'),
      ).rejects.toThrow('Cancele a consulta antes de removê-la fisicamente');
      expect(consultaModel.findByIdAndDelete).not.toHaveBeenCalled();
    },
  );

  it('returns not found when hard-deleting a missing consultation', async () => {
    consultaModel.findById.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });

    await expect(
      service.remove('507f1f77bcf86cd799439011'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
