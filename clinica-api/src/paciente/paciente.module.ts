import { Module } from '@nestjs/common';
import { PacienteController } from './paciente.controller.js';
import { PacienteService } from './paciente.service.js';
import { MongooseModule } from '@nestjs/mongoose';
import { Paciente, PacienteSchema } from './schema/pacienteschema.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Paciente.name, schema: PacienteSchema }])],
  controllers: [PacienteController],
  providers: [PacienteService]
})
export class PacienteModule {}
